import jwt from 'jsonwebtoken';
import { User, Store } from '../models/index.js';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_for_local_development_only';

export const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication token missing or malformed' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    
    // Fetch user to ensure they still exist and attach to request
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'User no longer exists' });
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role
    };

    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    return res.status(401).json({ message: 'Invalid or expired authentication token' });
  }
};

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: `Forbidden: Access restricted to roles: [${roles.join(', ')}]` 
      });
    }
    next();
  };
};

/**
 * Verifies that the authenticated user owns the target store (or is an authorized staff member / SuperAdmin)
 * and optionally checks role-based permissions.
 * Returns { allowed: true, store, effectiveRole } or { allowed: false, status, message }.
 */
export const verifyStoreAccess = async (storeId, user, allowedRoles = ['Owner', 'Manager', 'Cashier', 'Vendor']) => {
  if (!storeId) {
    return { allowed: false, status: 400, message: 'Store ID is required' };
  }
  const store = await Store.findById(storeId);
  if (!store) {
    return { allowed: false, status: 404, message: 'Store not found' };
  }

  if (user.role === 'SuperAdmin') {
    return { allowed: true, store, effectiveRole: 'SuperAdmin' };
  }

  const ownerId = store.ownerId ? store.ownerId.toString() : '';
  if (ownerId === user.id) {
    return { allowed: true, store, effectiveRole: 'Owner' };
  }

  const staffEntry = Array.isArray(store.staff)
    ? store.staff.find(s => (s.userId && s.userId.toString() === user.id) || (s.email && s.email === user.email))
    : null;

  if (!staffEntry) {
    return { allowed: false, status: 403, message: 'Forbidden: You do not have access to this store' };
  }

  const effectiveRole = staffEntry.role || user.role;
  if (allowedRoles.length > 0 && !allowedRoles.includes(effectiveRole)) {
    return {
      allowed: false,
      status: 403,
      message: `Forbidden: Store action requires one of roles [${allowedRoles.join(', ')}]`
    };
  }

  return { allowed: true, store, effectiveRole };
};

/**
 * Express middleware that enforces store-level data isolation from req.params.storeId, req.params.id, or req.body.storeId.
 */
export const requireStoreAccess = (allowedRoles = ['Owner', 'Manager', 'Cashier', 'Vendor']) => {
  return async (req, res, next) => {
    try {
      const storeId = req.params.storeId || req.body?.storeId || req.query?.storeId;
      const result = await verifyStoreAccess(storeId, req.user, allowedRoles);
      if (!result.allowed) {
        return res.status(result.status).json({ message: result.message });
      }
      req.store = result.store;
      req.storeRole = result.effectiveRole;
      next();
    } catch (err) {
      console.error('Store access verification error:', err);
      res.status(500).json({ message: 'Error verifying store permissions' });
    }
  };
};
