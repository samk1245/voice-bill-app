import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { logout } from '../../store/authSlice.js';
import { parseVoiceCommand } from '../../utils/nlpParser.js';
import {
  playScanBeep,
  playSuccessChime,
  playDeleteSound,
  playClickSound,
  speakVoice
} from '../../utils/audioFeedback.js';
import Sidebar from '../../components/Sidebar.jsx';
import TopNav from '../../components/TopNav.jsx';
import TemplateSelectorModal from '../../components/TemplateSelectorModal.jsx';
import HelpShortcutsModal from '../../components/HelpShortcutsModal.jsx';
import ThermalReceipt from '../../components/ThermalReceipt.jsx';
import CameraBarcodeScannerModal from '../../components/CameraBarcodeScannerModal.jsx';
import CashDrawerReconciliationModal from '../../components/CashDrawerReconciliationModal.jsx';
import SettingsHub from '../../components/SettingsHub.jsx';
import CommandPalette from '../../components/CommandPalette.jsx';
import SplitPaymentModal from '../../components/SplitPaymentModal.jsx';
import PriceCheckerModal from '../../components/PriceCheckerModal.jsx';
import { PALETTES, getSavedThemePalette, applyThemePalette } from '../../utils/themePalettes.js';
import { 
  exportInvoicesToCSV, 
  exportProductsToCSV, 
  exportCustomersToCSV, 
  exportExpensesToCSV 
} from '../../utils/csvExporter.js';

import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';

import { 
  LayoutDashboard, ShoppingCart, Package, Users, FileText, 
  BarChart3, Settings, Mic, MicOff, Search, Plus, Trash2, 
  Edit3, Printer, Share2, Download, RefreshCw, CheckCircle2, 
  AlertTriangle, X, Check, ArrowRight, ArrowLeft, Sun, Moon, 
  Volume2, VolumeX, Shield, CreditCard, Landmark, DollarSign,
  TrendingUp, Phone, Mail, MapPin, Upload, ChevronDown, 
  ChevronRight, Filter, AlertCircle, Sparkles, Send, Copy,
  QrCode, Zap, ShoppingBag, Truck, FileCheck, HelpCircle,
  Clock, Calendar, Award, Layers, Tag, Sliders, ArrowUpRight,
  Receipt, Wallet, CheckSquare, RefreshCcw, Wifi, WifiOff
} from 'lucide-react';

const CHART_COLORS = ['#713CFF', '#287BFF', '#00E5FF', '#B69CFF', '#10b981', '#f59e0b'];

export default function VendorDashboard() {
  const { user, token } = useSelector(state => state.auth);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  // Layout & Theme States
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('voicebill_dark_mode') === 'true';
  });
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // Active Navigation Tab: 15 sections
  const [activeTab, setActiveTab] = useState('billing');

  // Modals
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [templateLoading, setTemplateLoading] = useState(false);

  // Audio & Talkback
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [talkbackEnabled, setTalkbackEnabled] = useState(true);

  // Global Search
  const [globalSearch, setGlobalSearch] = useState('');
  const [currency, setCurrency] = useState('₹');
  const [voiceLang, setVoiceLang] = useState('hi-IN');
  const [showCashDrawerModal, setShowCashDrawerModal] = useState(false);
  const [redeemedPoints, setRedeemedPoints] = useState(0);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [deleteInvoiceModal, setDeleteInvoiceModal] = useState({ isOpen: false, invoice: null, loading: false });
  const [customerDetailModal, setCustomerDetailModal] = useState({ isOpen: false, customer: null });
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState('All');
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');

  // Stores & Shop Data
  const [stores, setStores] = useState([]);
  const [selectedStore, setSelectedStore] = useState(null);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [bills, setBills] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeRole, setActiveRole] = useState(user?.role || 'Owner');

  // Toast Notifications
  const [toasts, setToasts] = useState([]);
  const addToast = (message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  };

  // Voice Billing States
  const [isRecording, setIsRecording] = useState(false);
  const [speechText, setSpeechText] = useState('');
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [micPermission, setMicPermission] = useState('prompt');
  const [voiceHistory, setVoiceHistory] = useState([]);
  const [showVoiceConfirmModal, setShowVoiceConfirmModal] = useState(false);
  const recognitionRef = useRef(null);

  // Current Bill Form & Cart
  const [cartItems, setCartItems] = useState([]);
  const [cartCustomer, setCartCustomer] = useState(null);
  const [cartCustomerInput, setCartCustomerInput] = useState({ name: '', mobile: '', address: '', gstin: '' });
  const [overallDiscount, setOverallDiscount] = useState(0);
  const [isInterState, setIsInterState] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [amountPaid, setAmountPaid] = useState('');
  const [cashReceived, setCashReceived] = useState('');
  const [billNotes, setBillNotes] = useState('');
  const [isSubmittingBill, setIsSubmittingBill] = useState(false);

  // Billing Shelf Filters
  const [billingProductSearch, setBillingProductSearch] = useState('');
  const [billingCategoryFilter, setBillingCategoryFilter] = useState('All');

  // POS Grid Mode
  const [posCategoryFilter, setPosCategoryFilter] = useState('All');
  const [posSearch, setPosSearch] = useState('');

  // Barcode & Ambiguity Modals
  const [showBarcodeModal, setShowBarcodeModal] = useState(false);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [clarifications, setClarifications] = useState([]);
  const [showClarificationModal, setShowClarificationModal] = useState(false);

  // Generated Invoice for Receipt Preview Modal
  const [receiptInvoice, setReceiptInvoice] = useState(null);

  // Split Payment, Price Checker & Theme System
  const [showSplitModal, setShowSplitModal] = useState(false);
  const [showPriceCheckerModal, setShowPriceCheckerModal] = useState(false);
  const [activePalette, setActivePalette] = useState(() => getSavedThemePalette().id);
  const [showMarginInCart, setShowMarginInCart] = useState(true);
  const [inventoryRunRateFilter, setInventoryRunRateFilter] = useState('All');
  const [inventorySearchQuery, setInventorySearchQuery] = useState('');
  const [splitDetails, setSplitDetails] = useState(null);

  // Product & Inventory Management
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('All');
  const [productSortBy, setProductSortBy] = useState('name');
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState({
    name: '', sku: '', barcode: '', category: 'General', unit: 'piece',
    price: '', costPrice: '', taxRate: 5, stock: '', lowStockAlertLimit: 10,
    status: 'Active', image: '', isService: false, batchNumber: '', expiryDate: ''
  });
  const [showStockAdjustModal, setShowStockAdjustModal] = useState(false);
  const [stockAdjustItem, setStockAdjustItem] = useState(null);
  const [stockAdjustQty, setStockAdjustQty] = useState('');
  const [stockAdjustReason, setStockAdjustReason] = useState('Restock / Delivery');
  const [showBulkImportModal, setShowBulkImportModal] = useState(false);
  const [bulkCsvText, setBulkCsvText] = useState('');

  // Customer Management
  const [customerSearch, setCustomerSearch] = useState('');
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [newCustomerForm, setNewCustomerForm] = useState({ name: '', mobile: '', email: '', address: '', gstin: '' });
  const [selectedLedgerCustomer, setSelectedLedgerCustomer] = useState(null);
  const [showPayUdhaarModal, setShowPayUdhaarModal] = useState(false);
  const [payUdhaarCustomer, setPayUdhaarCustomer] = useState(null);
  const [payUdhaarAmount, setPayUdhaarAmount] = useState('');
  const [payUdhaarMode, setPayUdhaarMode] = useState('Cash');

  // Bills History
  const [billSearch, setBillSearch] = useState('');
  const [billStatusFilter, setBillStatusFilter] = useState('All');

  // Expenses Management
  const [expenseSearch, setExpenseSearch] = useState('');
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState('All');
  const [showAddExpenseModal, setShowAddExpenseModal] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    category: 'Utilities',
    amount: '',
    description: '',
    paymentMethod: 'UPI',
    reference: '',
    date: new Date().toISOString().slice(0, 10)
  });

  // Suppliers Management
  const [suppliers, setSuppliers] = useState([
    { _id: 'sup_1', name: 'Metro Cash & Carry Wholesale', contactPerson: 'Suresh Kumar', mobile: '9811223344', email: 'orders@metrowholesale.in', category: 'FMCG & Groceries', pendingPayable: 14500 },
    { _id: 'sup_2', name: 'Modern Packaging & Polythene Supplies', contactPerson: 'Vikas Jain', mobile: '9822334455', email: 'vikas@modernpack.com', category: 'Packing Materials', pendingPayable: 2200 },
    { _id: 'sup_3', name: 'Shree Balaji Dairy Farm Ltd', contactPerson: 'Mukesh Yadav', mobile: '9833445566', email: 'balajidairy@gmail.com', category: 'Dairy & Ghee', pendingPayable: 5800 }
  ]);
  const [supplierSearch, setSupplierSearch] = useState('');
  const [showAddSupplierModal, setShowAddSupplierModal] = useState(false);
  const [supplierForm, setSupplierForm] = useState({
    name: '', contactPerson: '', mobile: '', email: '', category: 'FMCG', pendingPayable: ''
  });

  // Quotations & Estimates
  const [quotations, setQuotations] = useState([
    {
      _id: 'quot_101',
      quotationNumber: 'EST-2026-001',
      customerName: 'Gupta Sweets & Caterers',
      customerMobile: '9811998877',
      validUntil: '2026-11-05',
      itemsCount: 4,
      totalAmount: 18450,
      createdAt: '2026-10-18T11:00:00.000Z',
      items: [
        { name: 'Fortune Sunlite Sunflower Oil 1L', quantity: 50, price: 145, lineTotal: 7250 },
        { name: 'Basmati Rice (Chawal) 25kg Bag', quantity: 2, price: 3400, lineTotal: 6800 },
        { name: 'Refined Sugar 50kg Sack', quantity: 2, price: 2100, lineTotal: 4200 },
        { name: 'Amul Butter 100g', quantity: 4, price: 50, lineTotal: 200 }
      ]
    }
  ]);
  const [showQuotationModal, setShowQuotationModal] = useState(false);

  // BillMate AI Copilot
  const [billmateMessages, setBillmateMessages] = useState([
    {
      id: 1,
      sender: 'ai',
      text: '👋 Namaste! I am BillMate AI, your universal billing & business copilot. You can ask me sales insights, check outstanding Udhaar, inspect low stock, or say "Log expense 500 for electricity"!',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [billmateInput, setBillmateInput] = useState('');
  const [billmateLoading, setBillmateLoading] = useState(false);
  const billmateScrollRef = useRef(null);

  // Sync Dark Mode with <html>
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const toggleDarkMode = () => {
    setDarkMode(prev => {
      const next = !prev;
      localStorage.setItem('voicebill_dark_mode', String(next));
      return next;
    });
  };

  // Online / Offline Listeners
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      addToast('Back online! Transactions will sync automatically.', 'success');
    };
    const handleOffline = () => {
      setIsOnline(false);
      addToast('Working offline. Bills will be queued locally.', 'warning');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Global Keyboard Shortcuts Listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ctrl + B -> Voice Bill
      if (e.ctrlKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setActiveTab('billing');
      }
      // Ctrl + M -> Manual POS Grid
      else if (e.ctrlKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setActiveTab('pos');
      }
      // Ctrl + I -> BillMate AI
      else if (e.ctrlKey && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setActiveTab('billmate');
      }
      // Ctrl + K / Cmd + K -> Open Command Palette
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette(prev => !prev);
      }
      // Ctrl + P -> Instant Price & Stock Checker
      else if (e.ctrlKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setShowPriceCheckerModal(true);
      }
      // Esc -> Close active modals
      else if (e.key === 'Escape') {
        setShowCommandPalette(false);
        setShowPriceCheckerModal(false);
        setShowSplitModal(false);
        setShowVoiceConfirmModal(false);
        setDeleteInvoiceModal({ isOpen: false, invoice: null, loading: false });
        setCustomerDetailModal({ isOpen: false, customer: null });
        setShowTemplateModal(false);
        setShowHelpModal(false);
        setShowBarcodeModal(false);
        setShowClarificationModal(false);
        setShowProductModal(false);
        setShowStockAdjustModal(false);
        setShowBulkImportModal(false);
        setShowAddCustomerModal(false);
        setShowPayUdhaarModal(false);
        setShowAddExpenseModal(false);
        setShowAddSupplierModal(false);
        setShowQuotationModal(false);
        setReceiptInvoice(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Initial Load: Stores
  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchStores();
  }, [user]);

  // Fetch Store Data when Selected Store changes
  useEffect(() => {
    if (selectedStore) {
      fetchAllStoreData(selectedStore._id);
    }
  }, [selectedStore]);

  // Web Speech Recognition Setup
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = voiceLang || 'hi-IN';

      recognition.onstart = () => {
        setIsRecording(true);
        setLiveTranscript('');
        setMicPermission('granted');
      };

      recognition.onresult = (event) => {
        let currentTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }
        setLiveTranscript(currentTranscript);
      };

      recognition.onerror = (event) => {
        console.warn('Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
          setMicPermission('denied');
          addToast('Microphone permission denied. Please allow microphone access in browser settings.', 'error');
        }
        setIsRecording(false);
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = recognition;
    } else {
      setMicPermission('unsupported');
    }

    return () => {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch (e) {}
      }
    };
  }, [selectedStore]);

  // Handle Voice Recording End -> Process Speech
  useEffect(() => {
    if (!isRecording && liveTranscript) {
      processVoiceCommand(liveTranscript);
      setLiveTranscript('');
    }
  }, [isRecording]);

  const toggleRecording = () => {
    if (isRecording) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setIsRecording(false);
    } else {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.start();
          if (soundEnabled) playClickSound();
        } catch (err) {
          console.warn('Speech start error:', err);
        }
      } else {
        addToast('Voice recognition is not supported in this browser. Please use keyboard text entry below.', 'info');
      }
    }
  };

  // API Data Fetchers
  const fetchStores = async () => {
    try {
      const res = await fetch('/api/stores/my-stores', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setStores(data);
        if (data.length > 0) setSelectedStore(data[0]);
      }
    } catch (err) {
      console.error('Fetch stores error:', err);
    }
  };

  const fetchAllStoreData = async (storeId) => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [prodRes, custRes, billRes, anaRes, expRes] = await Promise.all([
        fetch(`/api/products/store/${storeId}`, { headers }),
        fetch(`/api/customers/store/${storeId}`, { headers }),
        fetch(`/api/orders/store/${storeId}`, { headers }),
        fetch(`/api/orders/analytics/${storeId}`, { headers }),
        fetch(`/api/expenses/store/${storeId}`, { headers })
      ]);

      if (prodRes.ok) {
        const pData = await prodRes.json();
        setProducts(Array.isArray(pData) ? pData : pData.products || []);
      }
      if (custRes.ok) {
        const cData = await custRes.json();
        setCustomers(Array.isArray(cData) ? cData : cData.customers || []);
      }
      if (billRes.ok) {
        const bData = await billRes.json();
        setBills(Array.isArray(bData) ? bData : bData.orders || []);
      }
      if (anaRes.ok) {
        const aData = await anaRes.json();
        setAnalytics(aData);
      }
      if (expRes.ok) {
        const eData = await expRes.json();
        setExpenses(Array.isArray(eData) ? eData : eData.expenses || []);
      }
    } catch (err) {
      console.error('Fetch all store data error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Apply Industry Template
  const handleApplyTemplate = async (category, seedCatalog) => {
    if (!selectedStore) return;
    setTemplateLoading(true);
    try {
      const res = await fetch(`/api/stores/${selectedStore._id}/apply-template`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ category, seedCatalog })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to apply template');

      addToast(`Applied ${category} profile successfully!`, 'success');
      if (soundEnabled) playSuccessChime();
      setSelectedStore(data.store);
      setShowTemplateModal(false);
      fetchAllStoreData(selectedStore._id);
    } catch (err) {
      console.error('Apply template error:', err);
      addToast(err.message || 'Error applying template', 'error');
    } finally {
      setTemplateLoading(false);
    }
  };

  // Voice Command Processing
  const processVoiceCommand = async (commandText) => {
    if (!commandText || !commandText.trim()) return;
    setIsProcessingAI(true);
    setSpeechText(commandText);

    try {
      const parsed = parseVoiceCommand(commandText, products, customers);
      setVoiceHistory(prev => [
        { id: Date.now(), text: commandText, intent: parsed.intent, message: parsed.message },
        ...prev.slice(0, 4)
      ]);

      // Customer setting intent
      if (parsed.intent === 'customer_set') {
        setCartCustomerInput(prev => ({
          ...prev,
          name: parsed.customerName || prev.name,
          mobile: parsed.customerPhone || prev.mobile
        }));
        if (parsed.customer) {
          setCartCustomer(parsed.customer);
        }
        if (soundEnabled) playSuccessChime();
        if (talkbackEnabled) {
          speakVoice(`Customer ${parsed.customerName} set kar diya.`);
        }
        addToast(`Customer set to ${parsed.customerName}${parsed.customerPhone ? ` (${parsed.customerPhone})` : ''}`, 'info');
        setIsProcessingAI(false);
        return;
      }

      // Quantity change intent
      if (parsed.intent === 'update_quantity') {
        setCartItems(prev => {
          if (prev.length === 0) return prev;
          let found = false;
          return prev.map((item, idx) => {
            const isMatch = parsed.productName
              ? item.name.toLowerCase().includes(parsed.productName.toLowerCase())
              : idx === prev.length - 1;
            if (isMatch && !found) {
              found = true;
              const newQ = parsed.newQuantity || 1;
              return { ...item, quantity: newQ, lineTotal: item.price * newQ };
            }
            return item;
          });
        });
        if (soundEnabled) playClickSound();
        addToast(parsed.message || `Updated quantity to ${parsed.newQuantity}`, 'success');
        setIsProcessingAI(false);
        return;
      }

      // Remove item intent
      if (parsed.intent === 'remove_last_item') {
        setCartItems(prev => {
          if (prev.length === 0) return prev;
          const removed = prev[prev.length - 1];
          addToast(`Removed ${removed.name} from cart`, 'info');
          return prev.slice(0, -1);
        });
        if (soundEnabled) playDeleteSound();
        setIsProcessingAI(false);
        return;
      }

      if (parsed.intent === 'remove_item') {
        setCartItems(prev => {
          return prev.filter(item => 
            !item.name.toLowerCase().includes((parsed.productName || '').toLowerCase())
          );
        });
        if (soundEnabled) playDeleteSound();
        addToast(`Removed item ${parsed.productName} from cart`, 'info');
        setIsProcessingAI(false);
        return;
      }

      // Direct Action Commands
      if (parsed.intent === 'action') {
        if (parsed.action === 'clear_cart') {
          handleClearCart();
          addToast('Cart cleared via voice.', 'info');
        } else if (parsed.action === 'print_bill' || parsed.action === 'confirm_bill') {
          if (cartItems.length === 0) {
            addToast('Cart is empty. Add items before finalizing.', 'warning');
          } else {
            if (talkbackEnabled) {
              speakVoice(`Total ${computedTotals.grandTotal} rupaye ka bill confirm karein?`);
            }
            setShowVoiceConfirmModal(true);
          }
        } else if (parsed.action === 'generate_pdf') {
          if (cartItems.length > 0) {
            setShowVoiceConfirmModal(true);
          } else {
            addToast('Cart is empty. Add items first before generating PDF.', 'warning');
          }
        } else if (parsed.action === 'whatsapp_share') {
          handleShareWhatsApp();
        } else if (parsed.action === 'show_total') {
          if (talkbackEnabled) {
            speakVoice(`Aapka kul total hai ${computedTotals.grandTotal} rupaye.`);
          }
          addToast(`Total: ₹${computedTotals.grandTotal}`, 'info');
        }
        setIsProcessingAI(false);
        return;
      }

      if (parsed.intent === 'apply_discount') {
        if (parsed.discountType === 'percentage') {
          const discountAmt = Math.round((computedTotals.subtotal * (parsed.value / 100)) * 100) / 100;
          setOverallDiscount(discountAmt);
          addToast(`Applied ${parsed.value}% discount (-₹${discountAmt})`, 'success');
        } else {
          setOverallDiscount(parsed.value);
          addToast(`Applied ₹${parsed.value} flat discount`, 'success');
        }
        setIsProcessingAI(false);
        return;
      }

      if (parsed.intent === 'set_tax') {
        addToast(`Set default tax to ${parsed.taxRate}%`, 'info');
        setIsProcessingAI(false);
        return;
      }

      // Add detected items (check both parsed.items and parsed.detectedItems)
      const itemsToAdd = parsed.items || parsed.detectedItems || [];
      if (itemsToAdd.length > 0) {
        itemsToAdd.forEach(item => {
          addItemToCart(item, item.quantity || 1);
        });

        // Apply inline discount if spoken in the same compound sentence
        if (parsed.discount) {
          if (parsed.discount.discountType === 'percentage') {
            const addedSubtotal = itemsToAdd.reduce((s, i) => s + Number(i.price || 0) * Number(i.quantity || 1), 0);
            const newSubtotal = computedTotals.subtotal + addedSubtotal;
            const discountAmt = Math.round((newSubtotal * (parsed.discount.value / 100)) * 100) / 100;
            setOverallDiscount(discountAmt);
            addToast(`Added ${itemsToAdd.length} item(s) & applied ${parsed.discount.value}% discount (-${currency}${discountAmt}).`, 'success');
          } else {
            setOverallDiscount(parsed.discount.value);
            addToast(`Added ${itemsToAdd.length} item(s) & applied ${currency}${parsed.discount.value} discount.`, 'success');
          }
        } else {
          addToast(`Added ${itemsToAdd.length} item(s) from voice.`, 'success');
        }

        if (soundEnabled) playScanBeep();
        if (talkbackEnabled) {
          const names = itemsToAdd.map(i => `${i.quantity} ${i.name}`).join(' aur ');
          speakVoice(`${names} bill mein jod diya.`);
        }
      }

      // Customer detected inside multi-item sentence
      if (parsed.customer) {
        setCartCustomerInput(prev => ({
          ...prev,
          name: parsed.customer.name || prev.name,
          mobile: parsed.customer.mobile || prev.mobile
        }));
        setCartCustomer(parsed.customer);
      }

      // Ambiguity Clarifications
      if (parsed.clarifications && parsed.clarifications.length > 0) {
        setClarifications(parsed.clarifications);
        setShowClarificationModal(true);
      }
    } catch (err) {
      console.error('Process voice command error:', err);
      addToast('Voice parser error. Please try again.', 'error');
    } finally {
      setIsProcessingAI(false);
    }
  };

  // Clone / Duplicate an existing invoice into cart for instant repeat order
  const handleDuplicateInvoice = (invoice) => {
    if (!invoice || !invoice.items) return;
    setCartItems(invoice.items.map(item => ({
      productId: item.productId,
      sku: item.sku || 'SKU-000',
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      unit: item.unit || 'pcs',
      taxRate: item.taxRate || 5,
      lineTotal: item.lineTotal || (item.price * item.quantity)
    })));
    setCartCustomerInput({
      name: invoice.customerName || '',
      mobile: invoice.customerMobile || '',
      address: invoice.customerAddress || '',
      gstin: invoice.customerGstin || ''
    });
    setOverallDiscount(invoice.discount || 0);
    setActiveTab('billing');
    addToast(`Cloned Invoice #${invoice.invoiceNumber} into active cart!`, 'info');
    if (soundEnabled) playClickSound();
  };

  const confirmDeleteInvoice = async () => {
    const inv = deleteInvoiceModal.invoice;
    if (!inv) return;
    setDeleteInvoiceModal(prev => ({ ...prev, loading: true }));
    try {
      const res = await fetch(`/api/orders/${inv._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to delete invoice');
      
      setBills(prev => prev.filter(b => b._id !== inv._id));
      addToast(`Invoice #${inv.invoiceNumber} deleted and stock restored.`, 'success');
      if (soundEnabled) playDeleteSound();
      setDeleteInvoiceModal({ isOpen: false, invoice: null, loading: false });
      if (selectedStore) fetchAllStoreData(selectedStore._id);
    } catch (err) {
      console.error('Delete invoice error:', err);
      addToast(err.message || 'Error deleting invoice', 'error');
      setDeleteInvoiceModal(prev => ({ ...prev, loading: false }));
    }
  };

  // Cart Management
  const addItemToCart = (product, customQty = 1) => {
    setCartItems(prev => {
      const existingIdx = prev.findIndex(item => 
        (item.productId && product._id && item.productId === product._id) ||
        (item.name && product.name && item.name.toLowerCase() === product.name.toLowerCase())
      );

      const qtyToAdd = Number(product.quantity || customQty || 1);
      const unitPrice = Number(product.price || 0);
      const taxRate = Number(product.taxRate || 0);

      if (existingIdx >= 0) {
        const updated = [...prev];
        const existing = updated[existingIdx];
        const newQty = existing.quantity + qtyToAdd;
        const lineSubtotal = Math.round((existing.price * newQty) * 100) / 100;
        const lineTax = Math.round((lineSubtotal * (existing.taxRate / 100)) * 100) / 100;

        updated[existingIdx] = {
          ...existing,
          quantity: newQty,
          lineTotal: Math.round((lineSubtotal + lineTax) * 100) / 100
        };
        return updated;
      } else {
        const lineSubtotal = Math.round((unitPrice * qtyToAdd) * 100) / 100;
        const lineTax = Math.round((lineSubtotal * (taxRate / 100)) * 100) / 100;

        return [
          ...prev,
          {
            productId: product._id || product.productId || `custom_${Date.now()}`,
            sku: product.sku || 'SKU-GEN',
            name: product.name,
            price: unitPrice,
            costPrice: Number(product.costPrice || (unitPrice > 0 ? unitPrice * 0.75 : 0)),
            quantity: qtyToAdd,
            unit: product.unit || 'piece',
            taxRate,
            discount: 0,
            image: product.image || '',
            lineTotal: Math.round((lineSubtotal + lineTax) * 100) / 100
          }
        ];
      }
    });

    if (soundEnabled) playScanBeep();
  };

  const handleUpdateCartQty = (identifier, newQty) => {
    const qty = Number(newQty);
    if (qty <= 0) {
      handleRemoveCartItem(identifier);
      return;
    }

    setCartItems(prev => prev.map(item => {
      if (item.productId === identifier || item.name.toLowerCase() === String(identifier).toLowerCase()) {
        const lineSubtotal = Math.round((item.price * qty) * 100) / 100;
        const lineTax = Math.round((lineSubtotal * (item.taxRate / 100)) * 100) / 100;
        return {
          ...item,
          quantity: qty,
          lineTotal: Math.round((lineSubtotal + lineTax) * 100) / 100
        };
      }
      return item;
    }));
  };

  const handleRemoveCartItem = (identifier) => {
    setCartItems(prev => prev.filter(item => 
      item.productId !== identifier && item.name.toLowerCase() !== String(identifier).toLowerCase()
    ));
    if (soundEnabled) playDeleteSound();
  };

  const handleClearCart = () => {
    setCartItems([]);
    setCartCustomer(null);
    setCartCustomerInput({ name: '', mobile: '', address: '', gstin: '' });
    setOverallDiscount(0);
    setAmountPaid('');
    setCashReceived('');
    setBillNotes('');
    if (soundEnabled) playDeleteSound();
  };

  // Quick Grocery Cart Loader
  const handleLoadQuickGroceryCart = () => {
    const popularSamples = [
      { name: 'Basmati Rice (Chawal)', sku: 'GRA-RIC-001', price: 60, quantity: 2, unit: 'kg', taxRate: 5, image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=300&q=80' },
      { name: 'Aashirvaad Shudh Chakki Atta 5kg', sku: 'GRA-AAT-003', price: 235, quantity: 1, unit: 'packet', taxRate: 5, image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=300&q=80' },
      { name: 'Tata Salt Vacuum Evaporated 1kg', sku: 'GRO-SAL-009', price: 28, quantity: 1, unit: 'packet', taxRate: 0, image: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=300&q=80' },
      { name: 'Maggi 2-Minute Masala Noodles 70g', sku: 'SNK-MAG-015', price: 14, quantity: 3, unit: 'packet', taxRate: 12, image: 'https://images.unsplash.com/photo-1612927601601-6638404737ce?auto=format&fit=crop&w=300&q=80' },
      { name: 'Amul Butter Pasteurized 100g', sku: 'DAI-BUT-013', price: 58, quantity: 1, unit: 'packet', taxRate: 12, image: 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?auto=format&fit=crop&w=300&q=80' },
      { name: 'Britannia Good Day Butter Cookies 120g', sku: 'SNK-GUD-017', price: 30, quantity: 2, unit: 'packet', taxRate: 5, image: 'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=300&q=80' }
    ];

    setCartItems(popularSamples.map(item => {
      const lineSub = item.price * item.quantity;
      const taxAmt = Math.round((lineSub * (item.taxRate / 100)) * 100) / 100;
      return {
        ...item,
        productId: `quick_${item.sku}`,
        discount: 0,
        taxAmount: taxAmt,
        lineTotal: Math.round((lineSub + taxAmt) * 100) / 100
      };
    }));

    setCartCustomerInput({
      name: 'Ramesh Kumar',
      mobile: '9876543210',
      address: 'B-42, Sector 4, Rohini, New Delhi',
      gstin: '07AAACR1234D1Z2'
    });

    if (soundEnabled) playSuccessChime();
    addToast('Loaded 6 popular grocery products with pictures into cart!', 'success');
  };

  // Grocery Combos
  const groceryCombos = [
    {
      id: 'chai_combo',
      name: 'Chai-Nashta Combo',
      badge: 'Popular',
      desc: 'Tata Tea + Parle-G + Good Day + Sugar',
      items: [
        { name: 'Tata Tea Premium Desh Ki Chai 500g', qty: 1 },
        { name: 'Sugar (Cheeni) 1kg', qty: 1 },
        { name: 'Parle-G Gold Biscuits 100g', qty: 2 },
        { name: 'Britannia Good Day Butter Cookies 120g', qty: 1 }
      ]
    },
    {
      id: 'dal_chawal',
      name: 'Dal-Chawal Staples',
      badge: 'Daily Essential',
      desc: 'Rice 2kg + Toor Dal + Salt + Mustard Oil',
      items: [
        { name: 'Basmati Rice (Chawal)', qty: 2 },
        { name: 'Tata Sampann Toor Dal (Arhar) 1kg', qty: 1 },
        { name: 'Tata Salt Vacuum Evaporated 1kg', qty: 1 },
        { name: 'Fortune Kachi Ghani Mustard Oil 1L', qty: 1 }
      ]
    },
    {
      id: 'snack_pack',
      name: 'Snack Munchies Pack',
      badge: 'Quick Bite',
      desc: '2x Maggi + Coca-Cola + Kurkure + Lay\'s',
      items: [
        { name: 'Maggi 2-Minute Masala Noodles 70g', qty: 2 },
        { name: 'Coca Cola Bottle 500ml', qty: 1 },
        { name: 'Kurkure Masala Munch 82g', qty: 1 },
        { name: "Lay's India's Magic Masala Chips 50g", qty: 1 }
      ]
    },
    {
      id: 'clean_home',
      name: 'Home Hygiene Pack',
      badge: 'Weekly Kit',
      desc: 'Surf Excel + Vim Bar + Dettol Soap + Colgate',
      items: [
        { name: 'Surf Excel Easy Wash Detergent Powder 1kg', qty: 1 },
        { name: 'Vim Dishwash Lemon Bar 300g', qty: 2 },
        { name: 'Dettol Original Bathing Soap 125g', qty: 2 },
        { name: 'Colgate Strong Teeth Dental Cream 150g', qty: 1 }
      ]
    }
  ];

  
  // Calculate customer's earned loyalty points (1 point per 100 spent)
  const customerLoyaltyPoints = useMemo(() => {
    if (!cartCustomerInput.mobile || cartCustomerInput.mobile.trim().length < 10) return 0;
    const cPhone = cartCustomerInput.mobile.trim();
    const pastOrders = bills.filter(b => b.customerMobile && b.customerMobile.includes(cPhone) && b.status !== 'Cancelled');
    const totalSpent = pastOrders.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
    return Math.floor(totalSpent / 100);
  }, [cartCustomerInput.mobile, bills]);

  const handleAddCombo = (combo) => {
    let addedCount = 0;
    combo.items.forEach(cItem => {
      const match = products.find(p => p.name.toLowerCase().includes(cItem.name.toLowerCase().slice(0, 10)));
      if (match) {
        addItemToCart(match, cItem.qty);
        addedCount++;
      } else {
        addItemToCart({
          name: cItem.name,
          price: 50,
          quantity: cItem.qty,
          taxRate: 5,
          unit: 'packet'
        }, cItem.qty);
        addedCount++;
      }
    });

    if (soundEnabled) playSuccessChime();
    addToast(`Added ${combo.name} (${addedCount} items) to bill!`, 'success');
  };

  // Accurate Decimal Calculation Engine & Live Profit Margin Analysis
  const computedTotals = useMemo(() => {
    let subtotal = 0;
    let totalTax = 0;
    let totalCost = 0;

    cartItems.forEach(item => {
      const lineSubtotal = Math.round((item.price * item.quantity) * 100) / 100;
      const taxable = Math.max(0, lineSubtotal - (item.discount || 0));
      const lineTax = Math.round((taxable * ((item.taxRate || 0) / 100)) * 100) / 100;
      subtotal += lineSubtotal;
      totalTax += lineTax;

      const unitCost = Number(item.costPrice || (item.price ? item.price * 0.75 : 0));
      totalCost += Math.round((unitCost * item.quantity) * 100) / 100;
    });

    subtotal = Math.round(subtotal * 100) / 100;
    totalTax = Math.round(totalTax * 100) / 100;
    totalCost = Math.round(totalCost * 100) / 100;

    const loyaltyDiscount = Math.min(Number(redeemedPoints || 0), subtotal);
    const discount = Math.round((Number(overallDiscount || 0) + loyaltyDiscount) * 100) / 100;
    const grandTotal = Math.round(Math.max(0, subtotal - discount + totalTax) * 100) / 100;

    const netRevenue = Math.max(0, subtotal - discount);
    const grossProfit = Math.round(Math.max(0, netRevenue - totalCost) * 100) / 100;
    const profitMargin = netRevenue > 0 ? Math.round(((grossProfit / netRevenue) * 100) * 10) / 10 : 0;

    let paid = amountPaid !== '' ? Number(amountPaid) : null;
    if (paid === null) {
      paid = (paymentMethod === 'Credit/Udhaar' || paymentMethod === 'Udhaar') ? 0 : grandTotal;
    }
    paid = Math.round(Math.max(0, paid) * 100) / 100;
    const balanceDue = Math.round(Math.max(0, grandTotal - paid) * 100) / 100;

    const cashRec = cashReceived !== '' ? Number(cashReceived) : paid;
    const changeReturn = Math.round(Math.max(0, cashRec - grandTotal) * 100) / 100;

    const taxBreakdown = isInterState
      ? { cgst: 0, sgst: 0, igst: totalTax }
      : { cgst: Math.round((totalTax / 2) * 100) / 100, sgst: Math.round((totalTax / 2) * 100) / 100, igst: 0 };

    return {
      subtotal,
      discount,
      totalTax,
      grandTotal,
      totalCost,
      grossProfit,
      profitMargin,
      paid,
      balanceDue,
      changeReturn,
      taxBreakdown
    };
  }, [cartItems, overallDiscount, redeemedPoints, amountPaid, paymentMethod, cashReceived, isInterState]);

  // Authentic Co-Occurrence Basket Association (Strictly Genuine Historical Data)
  const smartBasketSuggestions = useMemo(() => {
    if (cartItems.length === 0 || bills.length === 0) return [];
    const cartProductNames = new Set(cartItems.map(i => (i.name || '').toLowerCase()));
    const companionCounts = {};
    let matchingBillsCount = 0;

    bills.forEach(bill => {
      if (bill.status === 'Cancelled' || !bill.items) return;
      const billNames = bill.items.map(i => (i.name || '').toLowerCase());
      const hasCartItem = billNames.some(name => cartProductNames.has(name));
      if (hasCartItem) {
        matchingBillsCount++;
        bill.items.forEach(item => {
          const lower = (item.name || '').toLowerCase();
          if (!cartProductNames.has(lower)) {
            companionCounts[lower] = (companionCounts[lower] || 0) + 1;
          }
        });
      }
    });

    if (matchingBillsCount === 0) return [];

    const sorted = Object.entries(companionCounts)
      .map(([name, count]) => {
        const product = products.find(p => (p.name || '').toLowerCase() === name);
        const frequency = Math.round((count / matchingBillsCount) * 100);
        return { name, count, frequency, product };
      })
      .filter(item => item.product && item.frequency >= 15)
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 4);

    return sorted;
  }, [cartItems, bills, products]);

  // Predictive Inventory Run-Rate & Days-of-Supply Engine (Authentic Math from Real Bills)
  const inventoryAnalysis = useMemo(() => {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const salesVelocity = {};

    bills.forEach(bill => {
      if (bill.status === 'Cancelled' || !bill.items) return;
      const bDate = new Date(bill.createdAt);
      if (bDate >= thirtyDaysAgo) {
        bill.items.forEach(item => {
          const key = (item.productId && item.productId !== 'SKU-GEN') 
            ? item.productId 
            : (item.name || '').toLowerCase();
          salesVelocity[key] = (salesVelocity[key] || 0) + Number(item.quantity || 1);
        });
      }
    });

    return products.map(product => {
      const pKey = product._id ? product._id : (product.name || '').toLowerCase();
      const unitsSold30d = salesVelocity[pKey] || salesVelocity[(product.name || '').toLowerCase()] || 0;
      const dailyRunRate = Math.round((unitsSold30d / 30) * 100) / 100;
      const currentStock = Number(product.stock || 0);
      
      let daysOfSupply = 999;
      if (dailyRunRate > 0) {
        daysOfSupply = Math.round(currentStock / dailyRunRate);
      } else if (currentStock === 0) {
        daysOfSupply = 0;
      }

      let status = 'healthy';
      if (currentStock === 0 || daysOfSupply <= 3) {
        status = 'critical';
      } else if (daysOfSupply <= 7) {
        status = 'low';
      } else if (unitsSold30d === 0) {
        status = 'idle';
      }

      const targetStock14d = Math.max(10, Math.ceil(dailyRunRate * 14));
      const suggestedReorderQty = Math.max(0, targetStock14d - currentStock);

      const cost = Number(product.costPrice || (product.price ? product.price * 0.75 : 0));
      const price = Number(product.price || 0);
      const marginPct = price > 0 ? Math.round((((price - cost) / price) * 100) * 10) / 10 : 0;

      return {
        ...product,
        unitsSold30d,
        dailyRunRate,
        daysOfSupply,
        status,
        suggestedReorderQty,
        costPrice: cost,
        marginPct
      };
    });
  }, [products, bills]);

  // 1-Click Purchase Order WhatsApp Generator
  const handleReorderWhatsApp = (item) => {
    const storeName = selectedStore?.name || 'VoiceBill AI Store';
    const text = `Hello, Purchase Order from ${storeName}:\nPlease dispatch ${item.suggestedReorderQty || 20} ${item.unit || 'units'} of "${item.name}" (SKU: ${item.sku || 'N/A'}). Kindly share invoice & ETA.`;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  // Quick Stock Adjust
  const handleQuickStockAdjust = async (productId, delta) => {
    const product = products.find(p => p._id === productId);
    if (!product) return;
    const newStock = Math.max(0, Number(product.stock || 0) + delta);
    try {
      const res = await fetch(`/api/products/${productId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ stock: newStock })
      });
      if (res.ok) {
        setProducts(prev => prev.map(p => p._id === productId ? { ...p, stock: newStock } : p));
        addToast(`Updated stock for ${product.name} to ${newStock} units`, 'success');
        if (soundEnabled) playClickSound();
      }
    } catch (err) {
      console.error('Quick stock adjust error:', err);
    }
  };


  // Finalize & Save Bill (Supports Standard & Multi-Tender Split Payment)
  const handleFinalizeBill = async (autoPrint = false, splitData = null) => {
    if (cartItems.length === 0) {
      addToast('Cannot generate bill: Cart is empty. Please add items.', 'error');
      return;
    }

    const effectivePaid = splitData 
      ? Math.round((Number(splitData.cashPaid || 0) + Number(splitData.upiPaid || 0) + Number(splitData.cardPaid || 0)) * 100) / 100
      : computedTotals.paid;
    const effectiveBalance = Math.round(Math.max(0, computedTotals.grandTotal - effectivePaid) * 100) / 100;

    if (effectiveBalance > 0 && !cartCustomerInput.name.trim()) {
      addToast('Customer Name is required when there is an unpaid balance or Udhaar.', 'error');
      return;
    }

    setIsSubmittingBill(true);
    try {
      const payload = {
        storeId: selectedStore._id,
        customerName: cartCustomerInput.name || 'Walk-in Cash Customer',
        customerMobile: cartCustomerInput.mobile || '',
        customerAddress: cartCustomerInput.address || '',
        customerGstin: cartCustomerInput.gstin || '',
        items: cartItems,
        overallDiscount: computedTotals.discount,
        paymentMethod: splitData ? 'Split (Multi-Tender)' : paymentMethod,
        amountPaid: effectivePaid,
        cashReceived: splitData ? (splitData.cashTendered || splitData.cashPaid) : (cashReceived ? Number(cashReceived) : computedTotals.paid),
        changeReturn: splitData ? (splitData.cashChangeReturn || 0) : computedTotals.changeReturn,
        isInterState,
        notes: splitData?.notes || billNotes
      };

      // Offline draft support
      if (!isOnline) {
        const offlineId = `OFFLINE-${Date.now()}`;
        const offlineOrder = {
          ...payload,
          _id: offlineId,
          invoiceNumber: `VB-OFFLINE-${Math.floor(1000 + Math.random() * 9000)}`,
          totalAmount: computedTotals.grandTotal,
          subtotal: computedTotals.subtotal,
          tax: computedTotals.totalTax,
          taxBreakdown: computedTotals.taxBreakdown,
          balanceDue: computedTotals.balanceDue,
          paymentStatus: computedTotals.balanceDue === 0 ? 'Paid' : 'Partial',
          createdAt: new Date().toISOString()
        };
        const drafts = JSON.parse(localStorage.getItem('voicebill_offline_drafts') || '[]');
        drafts.push(offlineOrder);
        localStorage.setItem('voicebill_offline_drafts', JSON.stringify(drafts));
        
        addToast('Invoice saved locally to Offline Queue!', 'warning');
        setReceiptInvoice(offlineOrder);
        handleClearCart();
        setIsSubmittingBill(false);
        return;
      }

      const res = await fetch('/api/orders/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to create invoice.');
      }

      if (soundEnabled) playSuccessChime();
      if (talkbackEnabled) speakVoice(`Bill generate ho gaya. Total amount ${data.totalAmount} rupaye.`);

      addToast(`Invoice #${data.invoiceNumber} created successfully!`, 'success');
      setReceiptInvoice(data);

      handleClearCart();
      fetchAllStoreData(selectedStore._id);

      if (autoPrint) {
        setTimeout(() => window.print(), 600);
      }
    } catch (err) {
      console.error('Invoice finalize error:', err);
      addToast(err.message || 'Error creating bill.', 'error');
    } finally {
      setIsSubmittingBill(false);
    }
  };

  // Convert Quotation into Active Bill
  const handleConvertQuotationToBill = (quot) => {
    setCartItems(quot.items.map((it, idx) => ({
      productId: `quot_item_${idx}`,
      name: it.name,
      price: it.price,
      quantity: it.quantity,
      unit: 'piece',
      taxRate: 5,
      lineTotal: it.lineTotal || (it.price * it.quantity)
    })));
    setCartCustomerInput({
      name: quot.customerName,
      mobile: quot.customerMobile || '',
      address: '',
      gstin: ''
    });
    setActiveTab('billing');
    if (soundEnabled) playSuccessChime();
    addToast(`Quotation #${quot.quotationNumber} loaded into active bill tape!`, 'success');
  };

  // BillMate AI Message Sender
  const handleSendBillmateMessage = async (textToSend) => {
    const text = textToSend || billmateInput;
    if (!text || !text.trim() || !selectedStore) return;

    const userMsg = {
      id: Date.now(),
      sender: 'user',
      text: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setBillmateMessages(prev => [...prev, userMsg]);
    setBillmateInput('');
    setBillmateLoading(true);

    try {
      const res = await fetch('/api/nlp/billmate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ prompt: text.trim(), storeId: selectedStore._id })
      });

      const data = await res.json();
      const aiMsg = {
        id: Date.now() + 1,
        sender: 'ai',
        text: data.answer || 'I have analyzed your store records.',
        meta: data,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setBillmateMessages(prev => [...prev, aiMsg]);
      if (soundEnabled) playClickSound();

      // Refresh data if expense logged
      if (data.type === 'action_success') {
        fetchAllStoreData(selectedStore._id);
        addToast(data.answer, 'success');
      }
    } catch (err) {
      console.error('BillMate AI error:', err);
      setBillmateMessages(prev => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'ai',
          text: 'Sorry, I encountered an issue connecting to store data. Please try again.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setBillmateLoading(false);
    }
  };

  // Filtered Products for Billing Shelf
  const filteredBillingProducts = useMemo(() => {
    return products.filter(p => {
      const query = (billingProductSearch || globalSearch).toLowerCase().trim();
      const matchesSearch = !query || 
        (p.name || '').toLowerCase().includes(query) ||
        (p.sku || '').toLowerCase().includes(query) ||
        (p.barcode || '').toLowerCase().includes(query) ||
        (p.category || '').toLowerCase().includes(query);

      const matchesCat = billingCategoryFilter === 'All' || p.category === billingCategoryFilter;
      return matchesSearch && matchesCat;
    });
  }, [products, billingProductSearch, globalSearch, billingCategoryFilter]);

  // Product categories list
  const productCategories = useMemo(() => {
    const cats = new Set(products.map(p => p.category).filter(Boolean));
    return ['All', ...Array.from(cats)];
  }, [products]);

  // Expense creation
  const handleCreateExpense = async (e) => {
    e.preventDefault();
    if (!expenseForm.amount || !expenseForm.description) {
      addToast('Please enter an amount and description.', 'error');
      return;
    }

    try {
      const res = await fetch('/api/expenses/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...expenseForm,
          storeId: selectedStore._id
        })
      });

      if (!res.ok) throw new Error('Failed to record expense');
      const data = await res.json();
      addToast(`Recorded expense of ₹${data.amount} under ${data.category}`, 'success');
      setShowAddExpenseModal(false);
      setExpenseForm({
        category: 'Utilities',
        amount: '',
        description: '',
        paymentMethod: 'UPI',
        reference: '',
        date: new Date().toISOString().slice(0, 10)
      });
      fetchAllStoreData(selectedStore._id);
    } catch (err) {
      addToast(err.message || 'Error recording expense', 'error');
    }
  };

  return (
    <div className={`min-h-screen ${darkMode ? 'dark' : ''} bg-[#F8FAFF] dark:bg-[#080B1A] text-slate-800 dark:text-[#F8FAFF] flex flex-col font-sans transition-colors duration-300`}>
      
      {/* 1. COLLAPSIBLE SIDEBAR */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
        activeRole={activeRole}
        selectedStore={selectedStore}
        user={user}
        onLogout={() => {
          dispatch(logout());
          navigate('/login');
        }}
      />

      {/* 2. MAIN APP SHELL CONTAINER */}
      <div className={`flex-1 flex flex-col transition-all duration-300 ${sidebarCollapsed ? 'pl-20' : 'pl-64'}`}>
        
        {/* TOP NAV BAR */}
        <TopNav
          collapsed={sidebarCollapsed}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          selectedStore={selectedStore}
          stores={stores}
          onSelectStore={setSelectedStore}
          onOpenTemplateModal={() => setShowTemplateModal(true)}
          darkMode={darkMode}
          toggleDarkMode={toggleDarkMode}
          soundEnabled={soundEnabled}
          setSoundEnabled={setSoundEnabled}
          talkbackEnabled={talkbackEnabled}
          setTalkbackEnabled={setTalkbackEnabled}
          isOnline={isOnline}
          activeRole={activeRole}
          setActiveRole={setActiveRole}
          onOpenHelpModal={() => setShowHelpModal(true)}
          onOpenCashDrawerModal={() => setShowCashDrawerModal(true)}
          onOpenCommandPalette={() => setShowCommandPalette(true)}
          onOpenPriceChecker={() => setShowPriceCheckerModal(true)}
          activePalette={activePalette}
          onChangePalette={(palKey) => {
            applyThemePalette(palKey);
            setActivePalette(palKey);
          }}
          globalSearch={globalSearch}
          setGlobalSearch={setGlobalSearch}
          onNewBillClick={() => setActiveTab('billing')}
          currency={currency}
          setCurrency={setCurrency}
          voiceLang={voiceLang}
          setVoiceLang={setVoiceLang}
        />

        {/* 3. DYNAMIC CONTENT AREA FOR 15 MODULES */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">

          {/* =========================================================================
              TAB 1: DASHBOARD & LIVE ANALYTICS
          ========================================================================= */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6 animate-fade-in">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <LayoutDashboard className="h-6 w-6 text-violet-600 dark:text-violet-400" />
                    Business Intelligence Dashboard
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Real-time sales, tax collections, profit margins, and inventory health for {selectedStore?.name}.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => fetchAllStoreData(selectedStore?._id)}
                    className="p-2 rounded-xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 text-slate-600 dark:text-slate-300 hover:text-violet-600 transition shadow-sm"
                    title="Refresh data"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setShowCashDrawerModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold text-xs hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition flex items-center gap-1.5 shadow-sm"
                  >
                    <Landmark className="h-4 w-4 text-emerald-600" />
                    <span>Day-End Closing (Z-Report)</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('billing')}
                    className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs shadow-glow-violet transition flex items-center gap-2"
                  >
                    <Mic className="h-4 w-4" />
                    <span>Create Voice Bill</span>
                  </button>
                </div>
              </div>

              {/* 4 Metric KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200/80 dark:border-navy-700/80 shadow-card-soft">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold mb-2">
                    <span>TODAY'S SALES</span>
                    <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                      <TrendingUp className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-black text-slate-900 dark:text-white">
                    ₹{Number(analytics?.todaySales || 0).toLocaleString('en-IN')}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {analytics?.totalBills || 0} bills generated today
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200/80 dark:border-navy-700/80 shadow-card-soft">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold mb-2">
                    <span>THIS MONTH SALES</span>
                    <div className="p-1.5 rounded-lg bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400">
                      <DollarSign className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-black text-slate-900 dark:text-white">
                    ₹{Number(analytics?.monthSales || 0).toLocaleString('en-IN')}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Estimated Operating Profit: <strong className="text-emerald-600 dark:text-emerald-400">₹{Number(analytics?.estimatedProfit || (analytics?.monthSales || 0) * 0.18).toLocaleString('en-IN')}</strong>
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200/80 dark:border-navy-700/80 shadow-card-soft">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold mb-2">
                    <span>PENDING UDHAAR</span>
                    <div className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
                      <CreditCard className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-black text-amber-600 dark:text-amber-400">
                    ₹{Number(analytics?.outstandingUdhaar || 0).toLocaleString('en-IN')}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {customers.filter(c => Number(c.pendingCredit) > 0).length} customer(s) with balance
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200/80 dark:border-navy-700/80 shadow-card-soft">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold mb-2">
                    <span>INVENTORY STATUS</span>
                    <div className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-black text-slate-900 dark:text-white">
                    {products.length} Items
                  </div>
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold mt-1">
                    {analytics?.lowStockCount || products.filter(p => !p.isService && p.stock <= 10).length} low stock warnings
                  </p>
                </div>
              </div>

              {/* Charts Section: 7-day Sales & Top Categories */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 p-5 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4 flex items-center justify-between">
                    <span>7-Day Sales Trends</span>
                    <span className="text-xs text-slate-400 font-normal">Real billing records</span>
                  </h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics?.salesTrends || []}>
                        <defs>
                          <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#7c3aed" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={darkMode ? '#334155' : '#e2e8f0'} />
                        <XAxis dataKey="label" stroke={darkMode ? '#94a3b8' : '#64748b'} textAnchor="end" tick={{ fontSize: 11 }} />
                        <YAxis stroke={darkMode ? '#94a3b8' : '#64748b'} tick={{ fontSize: 11 }} />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: darkMode ? '#0f172a' : '#ffffff',
                            borderColor: darkMode ? '#334155' : '#e2e8f0',
                            borderRadius: '12px',
                            color: darkMode ? '#f8fafc' : '#0f172a'
                          }} 
                        />
                        <Area type="monotone" dataKey="sales" stroke="#7c3aed" strokeWidth={3} fillOpacity={1} fill="url(#salesGrad)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Top Selling Products */}
                <div className="p-5 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft flex flex-col">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                    Top Selling Products
                  </h3>
                  <div className="flex-1 overflow-y-auto space-y-3">
                    {(analytics?.topProducts || []).length > 0 ? (
                      analytics.topProducts.map((p, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-navy-900/60 border border-slate-100 dark:border-navy-700/60">
                          <div className="truncate pr-2">
                            <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{p.name}</p>
                            <p className="text-slate-400 text-[10px]">{p.quantity} {p.unit || 'units'} sold</p>
                          </div>
                          <span className="font-bold text-violet-600 dark:text-violet-400">
                            ₹{p.revenue}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-10 text-slate-400 text-xs">
                        No sales transactions recorded yet.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Recent Bills Table */}
              <div className="p-5 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Recent Finalized Invoices
                  </h3>
                  <button
                    onClick={() => setActiveTab('bills')}
                    className="text-xs text-violet-600 dark:text-violet-400 font-semibold hover:underline flex items-center gap-1"
                  >
                    <span>View All ({bills.length})</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-navy-900/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-navy-700">
                      <tr>
                        <th className="py-2.5 px-3">Invoice #</th>
                        <th className="py-2.5 px-3">Customer</th>
                        <th className="py-2.5 px-3">Items</th>
                        <th className="py-2.5 px-3">Total</th>
                        <th className="py-2.5 px-3">Payment</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-navy-700/50">
                      {bills.slice(0, 5).map((b) => (
                        <tr key={b._id} className="hover:bg-slate-50 dark:hover:bg-navy-900/40">
                          <td className="py-2.5 px-3 font-mono font-bold text-violet-600 dark:text-violet-400">{b.invoiceNumber}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">{b.customerName}</td>
                          <td className="py-2.5 px-3 text-slate-500">{(b.items || []).length} item(s)</td>
                          <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">₹{b.totalAmount}</td>
                          <td className="py-2.5 px-3">{b.paymentMethod}</td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              b.paymentStatus === 'Paid' ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800' :
                              b.paymentStatus === 'Partial' ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800' :
                              'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                            }`}>
                              {b.paymentStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 2: VOICE & SMART BILL WORKSPACE
          ========================================================================= */}
          {activeTab === 'billing' && (
            <div className="space-y-6 animate-fade-in">
              {/* Top Banner: Voice Microphone Bar (Charcoal + Soft Studio Orange + Cream) */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[#18181B] text-[#FAF8F5] shadow-md flex flex-col gap-3 border border-zinc-800 relative overflow-hidden">
                <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-4 z-10 w-full md:w-auto">
                    <button
                      onClick={toggleRecording}
                      className={`h-14 w-14 min-w-14 rounded-2xl flex items-center justify-center transition-all duration-200 active:scale-95 shadow-lg ${
                        isRecording 
                          ? 'bg-rose-600 text-white ring-4 ring-rose-500/40 animate-pulse' 
                          : 'bg-[#EA580C] hover:bg-[#C2410C] text-white'
                      }`}
                    >
                      {isRecording ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-base sm:text-lg font-bold flex flex-wrap items-center gap-2">
                        <span>{isRecording ? 'Listening... Speak Your Bill' : 'Voice Billing Studio'}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-500/15 text-orange-300 border border-orange-500/30">
                          Hinglish / Hindi / English
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          micPermission === 'denied'
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                            : isRecording
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                        }`}>
                          {micPermission === 'denied' ? 'Mic Blocked' : isRecording ? 'Mic Active' : 'Mic Ready'}
                        </span>
                      </h2>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        {liveTranscript || 'Try: "Add 2 kilos of rice at 60 rupees per kilo, 3 packets of milk, and apply 5% discount"'}
                      </p>
                      {isRecording && (
                        <div className="flex items-end gap-1 h-4 mt-1.5" aria-hidden="true">
                          {[0, 1, 2, 3, 4, 5, 6].map((bar) => (
                            <span
                              key={bar}
                              className="w-1 bg-[#EA580C] rounded-full wave-bar"
                              style={{ animationDelay: `${bar * 0.1}s` }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 z-10 w-full md:w-auto justify-end">
                    <button
                      onClick={handleLoadQuickGroceryCart}
                      className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-[#FAF8F5] text-xs font-semibold border border-zinc-700 transition flex items-center gap-1.5"
                      title="Instantly populates 6 popular grocery products with photos & prices into the cart"
                    >
                      <Sparkles className="h-4 w-4 text-amber-400" />
                      <span>Quick Fill Cart (6 Items)</span>
                    </button>
                    <button
                      onClick={() => setShowBarcodeModal(true)}
                      className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-[#FAF8F5] text-xs font-semibold border border-zinc-700 transition flex items-center gap-1.5"
                    >
                      <QrCode className="h-4 w-4 text-orange-400" />
                      <span>Barcode Scan</span>
                    </button>
                  </div>
                </div>

                {/* Recent Voice Command History */}
                {voiceHistory.length > 0 && (
                  <div className="pt-2 border-t border-zinc-800/80 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-zinc-500 font-semibold mr-1">Recent voice:</span>
                    {voiceHistory.map(vh => (
                      <span
                        key={vh.id}
                        className="px-2 py-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 truncate max-w-[240px]"
                        title={vh.message}
                      >
                        "{vh.text}"
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* ⚡ Quick Grocery Combos Strip */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Zap className="h-4 w-4 text-amber-500" />
                    1-Tap Quick Grocery Combos
                  </span>
                  <span className="text-[11px] text-slate-400 font-normal">Instant bundle billing</span>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {groceryCombos.map(combo => (
                    <button
                      key={combo.id}
                      onClick={() => handleAddCombo(combo)}
                      className="p-3 rounded-xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 hover:border-violet-500 dark:hover:border-violet-500 text-left transition shadow-card-soft group"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-violet-600 dark:group-hover:text-violet-400 truncate">
                          {combo.name}
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-violet-50 dark:bg-violet-950 text-violet-600 dark:text-violet-300">
                          {combo.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">{combo.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Main Billing Grid: Left Cart Tape (5 cols) & Right Product Shelf (7 cols) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* LEFT: CART TAPE & TOTALS (5 cols) */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-navy-700 pb-3">
                      <div className="flex items-center gap-2">
                        <ShoppingCart className="h-5 w-5 text-violet-600 dark:text-violet-400" />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Active Bill Tape</h3>
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-violet-100 dark:bg-violet-950 text-violet-600 dark:text-violet-300">
                          {cartItems.length}
                        </span>
                      </div>
                      {cartItems.length > 0 && (
                        <button
                          onClick={handleClearCart}
                          className="text-xs text-rose-500 hover:text-rose-600 font-semibold flex items-center gap-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Clear</span>
                        </button>
                      )}
                    </div>

                    {/* Customer Info Form */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <input
                        type="text"
                        placeholder="Customer Name"
                        value={cartCustomerInput.name}
                        onChange={(e) => setCartCustomerInput({ ...cartCustomerInput, name: e.target.value })}
                        className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-navy-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-violet-500"
                      />
                      <input
                        type="text"
                        placeholder="Mobile (10 digits)"
                        value={cartCustomerInput.mobile}
                        onChange={(e) => setCartCustomerInput({ ...cartCustomerInput, mobile: e.target.value })}
                        className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-navy-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-violet-500"
                      />
                    </div>

                    
                    {/* Customer Loyalty Points Redemption */}
                    {customerLoyaltyPoints > 0 && (
                      <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-between text-xs animate-fade-in">
                        <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300 font-medium truncate pr-2">
                          <Award className="h-4 w-4 text-amber-500 min-w-4" />
                          <span className="truncate">Loyalty: <strong>{customerLoyaltyPoints} pts</strong> ({currency}{customerLoyaltyPoints} discount value)</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (redeemedPoints > 0) {
                              setRedeemedPoints(0);
                              addToast('Cancelled points redemption', 'info');
                            } else {
                              setRedeemedPoints(customerLoyaltyPoints);
                              addToast(`Redeemed ${customerLoyaltyPoints} points for ${currency}${customerLoyaltyPoints} discount!`, 'success');
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg font-bold text-[11px] whitespace-nowrap transition ${
                            redeemedPoints > 0 
                              ? 'bg-amber-500 text-white shadow-sm' 
                              : 'bg-white dark:bg-navy-800 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700 hover:bg-amber-100'
                          }`}
                        >
                          {redeemedPoints > 0 ? '✓ Redeemed' : 'Redeem'}
                        </button>
                      </div>
                    )}

                    {/* Cart Items List with Photos */}
                    <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                      {cartItems.length > 0 ? (
                        cartItems.map((item, idx) => (
                          <div 
                            key={idx} 
                            className="p-2.5 rounded-xl bg-slate-50 dark:bg-navy-900/60 border border-slate-200/80 dark:border-navy-700/80 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-2.5 overflow-hidden">
                              {item.image ? (
                                <img 
                                  src={item.image} 
                                  alt={item.name}
                                  className="h-10 w-10 min-w-10 rounded-lg object-cover border border-slate-200 dark:border-navy-700"
                                  onError={(e) => { e.target.style.display = 'none'; }}
                                />
                              ) : (
                                <div className="h-10 w-10 min-w-10 rounded-lg bg-slate-200 dark:bg-navy-800 flex items-center justify-center font-bold text-slate-500 text-xs">
                                  {item.name.charAt(0)}
                                </div>
                              )}
                              <div className="truncate">
                                <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{item.name}</p>
                                <p className="text-[11px] text-slate-400">₹{item.price} × {item.quantity} {item.unit} ({item.taxRate}% GST)</p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <div className="flex items-center border border-slate-200 dark:border-navy-700 rounded-lg overflow-hidden bg-white dark:bg-navy-800">
                                <button
                                  onClick={() => handleUpdateCartQty(item.productId, item.quantity - 1)}
                                  className="px-2 py-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-700 font-bold"
                                >
                                  -
                                </button>
                                <span className="px-2 font-bold text-slate-800 dark:text-slate-200 text-xs">
                                  {item.quantity}
                                </span>
                                <button
                                  onClick={() => handleUpdateCartQty(item.productId, item.quantity + 1)}
                                  className="px-2 py-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-700 font-bold"
                                >
                                  +
                                </button>
                              </div>
                              <span className="font-bold text-slate-900 dark:text-white min-w-14 text-right">
                                ₹{item.lineTotal}
                              </span>
                              <button
                                onClick={() => handleRemoveCartItem(item.productId)}
                                className="p-1 text-slate-400 hover:text-rose-500 transition"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-12 text-slate-400 text-xs">
                          Cart is empty. Speak or tap products to add.
                        </div>
                      )}
                    </div>

                    {/* Authentic Co-Occurrence Basket Recommendations (Zero Hallucination) */}
                    {smartBasketSuggestions.length > 0 && (
                      <div className="pt-2 pb-1 border-t border-slate-100 dark:border-navy-700">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-600 dark:text-blue-400 mb-1.5">
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Customers Also Bought (Store History):</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {smartBasketSuggestions.map(rec => (
                            <button
                              key={rec.name}
                              type="button"
                              onClick={() => {
                                addItemToCart(rec.product, 1);
                                if (soundEnabled) playScanBeep();
                                addToast(`Added ${rec.product.name} to bill`, 'success');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 text-[11px] font-medium text-blue-700 dark:text-blue-300 transition flex items-center gap-1.5 active:scale-95"
                              title={`${rec.frequency}% of past customer baskets with these items also included ${rec.product.name}`}
                            >
                              <Plus className="h-3 w-3" />
                              <span>{rec.product.name}</span>
                              <span className="font-bold">({currency}{rec.product.price})</span>
                              <span className="text-[10px] text-blue-500 font-mono">[{rec.frequency}%]</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Calculation Summary Breakdown */}
                    <div className="pt-3 border-t border-slate-200 dark:border-navy-700 space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-500 dark:text-slate-400">
                        <span>Items Subtotal</span>
                        <span>₹{computedTotals.subtotal}</span>
                      </div>
                      <div className="flex justify-between text-slate-500 dark:text-slate-400">
                        <span>GST Tax Total</span>
                        <span>₹{computedTotals.totalTax}</span>
                      </div>
                      {computedTotals.discount > 0 && (
                        <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
                          <span>Discount Applied</span>
                          <span>-₹{computedTotals.discount}</span>
                        </div>
                      )}

                      {/* Gross Profit Margin Analysis */}
                      <div className="flex items-center justify-between text-xs py-1 border-t border-slate-100 dark:border-navy-700/60">
                        <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <span>Gross Margin</span>
                          <button
                            type="button"
                            onClick={() => setShowMarginInCart(!showMarginInCart)}
                            className="text-xs hover:opacity-80 transition"
                            title={showMarginInCart ? "Conceal margin from customer" : "Show profit margin"}
                          >
                            {showMarginInCart ? '👁️' : '🙈'}
                          </button>
                        </div>
                        {showMarginInCart ? (
                          <span className={`font-bold font-mono px-2 py-0.5 rounded-md text-[11px] ${
                            computedTotals.profitMargin >= 25 
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                              : computedTotals.profitMargin >= 15
                                ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                          }`}>
                            +{currency}{computedTotals.grossProfit} ({computedTotals.profitMargin}%)
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs italic">Hidden</span>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-200 dark:border-navy-700 flex justify-between items-baseline">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">Grand Total</span>
                        <span className="text-2xl font-black text-blue-600 dark:text-blue-400">₹{computedTotals.grandTotal}</span>
                      </div>
                    </div>

                    {/* Payment Mode Selector */}
                    <div className="space-y-2 pt-2">
                      <div className="grid grid-cols-5 gap-1.5 text-xs font-semibold">
                        {['Cash', 'UPI', 'Card', 'Split', 'Udhaar'].map(mode => (
                          <button
                            key={mode}
                            onClick={() => {
                              if (mode === 'Split') {
                                setPaymentMethod('Split');
                                setShowSplitModal(true);
                              } else {
                                setPaymentMethod(mode === 'Udhaar' ? 'Credit/Udhaar' : mode);
                              }
                            }}
                            className={`py-2 rounded-xl border text-center transition ${
                              (paymentMethod === mode || (mode === 'Udhaar' && paymentMethod === 'Credit/Udhaar'))
                                ? 'bg-blue-600 text-white border-blue-600 shadow-sm font-bold'
                                : 'bg-slate-50 dark:bg-navy-900 border-slate-200 dark:border-navy-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>

                      {/* Split Payment Breakdown Badge */}
                      {paymentMethod === 'Split' && splitDetails && (
                        <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs flex items-center justify-between">
                          <div className="text-emerald-800 dark:text-emerald-300 font-semibold truncate">
                            Split: Cash {currency}{splitDetails.cashPaid} + UPI {currency}{splitDetails.upiPaid}{splitDetails.cardPaid ? ` + Card ${currency}${splitDetails.cardPaid}` : ''}
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowSplitModal(true)}
                            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex-shrink-0 ml-2"
                          >
                            Edit
                          </button>
                        </div>
                      )}

                      {/* Cash Tender & Change Calculator */}
                      {paymentMethod === 'Cash' && (
                        <div className="flex items-center gap-2 text-xs">
                          <input
                            type="number"
                            placeholder="Cash Tendered (₹)"
                            value={cashReceived}
                            onChange={(e) => setCashReceived(e.target.value)}
                            className="flex-1 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-navy-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                          {computedTotals.changeReturn > 0 && (
                            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 font-bold">
                              Change: ₹{computedTotals.changeReturn}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Finalize Buttons */}
                    <div className="pt-2 flex gap-2">
                      <button
                        onClick={() => handleFinalizeBill(false)}
                        disabled={isSubmittingBill || cartItems.length === 0}
                        className="flex-1 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-sm shadow-glow-violet transition active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        <Check className="h-4 w-4" />
                        <span>{isSubmittingBill ? 'Finalizing...' : `Finalize & Bill ₹${computedTotals.grandTotal}`}</span>
                      </button>
                      <button
                        onClick={() => handleFinalizeBill(true)}
                        disabled={isSubmittingBill || cartItems.length === 0}
                        className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm transition active:scale-95 disabled:opacity-50"
                        title="Save & Print Receipt"
                      >
                        <Printer className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* RIGHT: FAST TOUCH PRODUCT SHELF (7 cols) */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft space-y-4">
                    {/* Shelf Search & Category Filter */}
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search shelf items..."
                          value={billingProductSearch}
                          onChange={(e) => setBillingProductSearch(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-navy-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-violet-500"
                        />
                      </div>
                      <select
                        value={billingCategoryFilter}
                        onChange={(e) => setBillingCategoryFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-navy-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-violet-500"
                      >
                        {productCategories.map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>

                    {/* Product Cards Grid with Photos */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[560px] overflow-y-auto pr-1">
                      {filteredBillingProducts.map(p => (
                        <div
                          key={p._id}
                          onClick={() => addItemToCart(p, 1)}
                          className="p-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50/60 dark:bg-navy-900/40 hover:border-violet-500 dark:hover:border-violet-500 transition-all cursor-pointer group flex flex-col justify-between"
                        >
                          <div>
                            {p.image ? (
                              <div className="h-24 w-full rounded-lg overflow-hidden mb-2 bg-white dark:bg-navy-950">
                                <img
                                  src={p.image}
                                  alt={p.name}
                                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                                  onError={(e) => { e.target.style.display = 'none'; }}
                                />
                              </div>
                            ) : (
                              <div className="h-24 w-full rounded-lg bg-slate-200 dark:bg-navy-800 flex items-center justify-center font-bold text-slate-400 mb-2">
                                <Package className="h-8 w-8 opacity-40" />
                              </div>
                            )}
                            <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 leading-tight group-hover:text-violet-600 dark:group-hover:text-violet-400">
                              {p.name}
                            </h4>
                            <p className="text-[10px] text-slate-400 mt-0.5">{p.category}</p>
                          </div>

                          <div className="pt-2 mt-2 border-t border-slate-200/60 dark:border-navy-700/60 flex items-center justify-between">
                            <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                              ₹{p.price}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-violet-600 text-white text-[11px] font-bold group-hover:bg-violet-500 transition">
                              + Add
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 3: MANUAL POS GRID
          ========================================================================= */}
          {activeTab === 'pos' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShoppingBag className="h-6 w-6 text-violet-600 dark:text-violet-400" />
                    Touch POS Register
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    High-speed touch-first cashier screen with large buttons and fast tender.
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab('billing')}
                  className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold shadow-glow-violet"
                >
                  Switch to Voice Billing
                </button>
              </div>

              {/* POS Touch Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {products.map(p => (
                  <button
                    key={p._id}
                    onClick={() => {
                      addItemToCart(p, 1);
                      addToast(`Added ${p.name}`, 'info');
                    }}
                    className="p-3 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 text-left hover:border-violet-500 active:scale-95 transition shadow-card-soft flex flex-col justify-between h-32"
                  >
                    <div>
                      <span className="text-[10px] font-semibold text-slate-400 uppercase">{p.category}</span>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 mt-0.5">{p.name}</h4>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-navy-700">
                      <span className="text-sm font-black text-violet-600 dark:text-violet-400">₹{p.price}</span>
                      <span className="text-[10px] text-slate-400">{p.unit}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 4: PRODUCTS & SERVICES CATALOG
          ========================================================================= */}
          {activeTab === 'products' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Package className="h-6 w-6 text-violet-600 dark:text-violet-400" />
                    Products & Services Catalog ({products.length})
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Manage goods, services, batches, expiry dates, and tax categories.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const ok = exportProductsToCSV(products);
                      if (ok) addToast('Exported product catalog to CSV file!', 'success');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-navy-800 border border-slate-200 dark:border-navy-700 text-slate-700 dark:text-slate-200 hover:text-violet-600 font-semibold text-xs flex items-center gap-1.5 transition shadow-sm"
                  >
                    <Download className="h-4 w-4" />
                    <span>Export Catalog CSV</span>
                  </button>
                  <button
                    onClick={() => {
                      setEditingProduct(null);
                      setProductForm({
                        name: '', sku: '', barcode: '', category: 'General', unit: 'piece',
                        price: '', costPrice: '', taxRate: 5, stock: '', lowStockAlertLimit: 10,
                        status: 'Active', image: '', isService: false, batchNumber: '', expiryDate: ''
                      });
                      setShowProductModal(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs shadow-glow-violet transition flex items-center gap-1.5"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add New Item</span>
                  </button>
                </div>
              </div>

              {/* Products Table */}
              <div className="p-5 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-navy-900/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-navy-700">
                      <tr>
                        <th className="py-2.5 px-3">Photo</th>
                        <th className="py-2.5 px-3">Item Name</th>
                        <th className="py-2.5 px-3">SKU / Barcode</th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3">Selling Price</th>
                        <th className="py-2.5 px-3">Tax</th>
                        <th className="py-2.5 px-3">Stock</th>
                        <th className="py-2.5 px-3">Type</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-navy-700/50">
                      {products.map(p => (
                        <tr key={p._id} className="hover:bg-slate-50 dark:hover:bg-navy-900/40">
                          <td className="py-2 px-3">
                            {p.image ? (
                              <img src={p.image} alt={p.name} className="h-8 w-8 rounded-lg object-cover" />
                            ) : (
                              <div className="h-8 w-8 rounded-lg bg-slate-200 dark:bg-navy-700 flex items-center justify-center font-bold text-slate-500 text-[10px]">{p.name.charAt(0)}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{p.name}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">{p.sku || p.barcode || '-'}</td>
                          <td className="py-2.5 px-3">{p.category}</td>
                          <td className="py-2.5 px-3 font-bold text-violet-600 dark:text-violet-400">₹{p.price}</td>
                          <td className="py-2.5 px-3">{p.taxRate}% GST</td>
                          <td className="py-2.5 px-3 font-semibold">
                            {p.isService ? 'Service' : `${p.stock} ${p.unit}`}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${p.isService ? 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300' : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'}`}>
                              {p.isService ? 'Service' : 'Physical'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 5: STOCK & INVENTORY
          ========================================================================= */}
          {activeTab === 'inventory' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <AlertTriangle className="h-6 w-6 text-amber-500" />
                    Predictive Stock & Inventory Run-Rate Advisor
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Real-time sales velocity, days-of-supply forecasts, and 1-click supplier purchase orders.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const ok = exportProductsToCSV(products);
                      if (ok) addToast('Exported inventory catalog to CSV!', 'success');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-amber-600 font-semibold text-xs flex items-center gap-1.5 transition shadow-sm"
                  >
                    <Download className="h-4 w-4" />
                    <span>Export CSV</span>
                  </button>
                  <button
                    onClick={() => setShowProductModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add New SKU</span>
                  </button>
                </div>
              </div>

              {/* 4 KPI Cards (Terracotta + Sand + Forest Green Palette) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">TOTAL STOCK IN WAREHOUSE</span>
                  <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                    {products.reduce((acc, p) => acc + (!p.isService ? Number(p.stock || 0) : 0), 0)} Units
                  </div>
                  <span className="text-[11px] text-slate-400 mt-0.5 block">{products.length} catalog items</span>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/40 shadow-sm">
                  <span className="text-[10px] text-rose-500 font-bold uppercase tracking-wider">CRITICAL STOCKOUTS (≤ 3 DAYS)</span>
                  <div className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
                    {inventoryAnalysis.filter(p => p.status === 'critical').length} Items
                  </div>
                  <span className="text-[11px] text-rose-500/80 mt-0.5 block">Urgent supplier reorder needed</span>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/40 shadow-sm">
                  <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider">REORDER SOON (≤ 7 DAYS)</span>
                  <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
                    {inventoryAnalysis.filter(p => p.status === 'low').length} Items
                  </div>
                  <span className="text-[11px] text-amber-500/80 mt-0.5 block">Stock depleting faster than buffer</span>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/40 shadow-sm">
                  <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider">INVENTORY COST VALUATION</span>
                  <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                    ₹{products.reduce((acc, p) => acc + (!p.isService ? (Number(p.costPrice || p.price * 0.8) * Number(p.stock || 0)) : 0), 0).toLocaleString('en-IN')}
                  </div>
                  <span className="text-[11px] text-emerald-600/80 mt-0.5 block">Total capital in inventory</span>
                </div>
              </div>

              {/* Filter Toolbar */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
                  {[
                    { id: 'All', label: 'All Items' },
                    { id: 'critical', label: 'Critical (≤ 3d)', count: inventoryAnalysis.filter(p => p.status === 'critical').length },
                    { id: 'low', label: 'Low Stock (≤ 7d)', count: inventoryAnalysis.filter(p => p.status === 'low').length },
                    { id: 'healthy', label: 'Healthy (> 7d)', count: inventoryAnalysis.filter(p => p.status === 'healthy').length },
                    { id: 'idle', label: 'Idle / No Sales', count: inventoryAnalysis.filter(p => p.status === 'idle').length }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setInventoryRunRateFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap flex items-center gap-1.5 ${
                        inventoryRunRateFilter === tab.id
                          ? 'bg-amber-700 text-white shadow-sm'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.count !== undefined && (
                        <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                          inventoryRunRateFilter === tab.id ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                        }`}>
                          {tab.count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                <div className="relative min-w-[240px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search product, SKU or category..."
                    value={inventorySearchQuery}
                    onChange={(e) => setInventorySearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Predictive Velocity Table */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="py-3 px-4">Product / SKU</th>
                        <th className="py-3 px-3">Stock Units</th>
                        <th className="py-3 px-3">Cost / Sell Price</th>
                        <th className="py-3 px-3">Gross Margin</th>
                        <th className="py-3 px-3">Daily Velocity</th>
                        <th className="py-3 px-3">Days of Supply</th>
                        <th className="py-3 px-3">Suggested PO Qty</th>
                        <th className="py-3 px-4 text-right">Quick Supplier Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {inventoryAnalysis
                        .filter(item => {
                          if (inventoryRunRateFilter !== 'All' && item.status !== inventoryRunRateFilter) return false;
                          if (!inventorySearchQuery.trim()) return true;
                          const q = inventorySearchQuery.toLowerCase();
                          return (item.name && item.name.toLowerCase().includes(q)) ||
                                 (item.sku && item.sku.toLowerCase().includes(q)) ||
                                 (item.category && item.category.toLowerCase().includes(q));
                        })
                        .map(item => (
                          <tr key={item._id || item.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900 dark:text-white">{item.name}</div>
                              <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                SKU: {item.sku || 'SKU-000'} • {item.category || 'General'}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-1.5">
                                <span className={`font-mono font-bold text-sm ${
                                  Number(item.stock) <= 0 
                                    ? 'text-rose-600 dark:text-rose-400' 
                                    : Number(item.stock) <= 5 
                                      ? 'text-amber-600 dark:text-amber-400' 
                                      : 'text-slate-900 dark:text-white'
                                }`}>
                                  {item.stock ?? 0}
                                </span>
                                <span className="text-[10px] text-slate-400">{item.unit || 'pcs'}</span>
                              </div>
                            </td>
                            <td className="py-3 px-3 font-mono">
                              <div className="text-slate-900 dark:text-white font-semibold">₹{item.price}</div>
                              <div className="text-[10px] text-slate-400">Cost: ₹{item.costPrice}</div>
                            </td>
                            <td className="py-3 px-3 font-mono">
                              <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                item.marginPct >= 25 
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400' 
                                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                              }`}>
                                {item.marginPct}%
                              </span>
                            </td>
                            <td className="py-3 px-3 font-mono">
                              <div className="font-bold text-slate-800 dark:text-slate-200">
                                {item.dailyRunRate > 0 ? `${item.dailyRunRate}/day` : '0/day'}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {item.unitsSold30d} sold in 30d
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              {item.status === 'critical' ? (
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800 flex items-center gap-1 w-max">
                                  <AlertTriangle className="h-3 w-3" />
                                  <span>{item.daysOfSupply}d (Critical)</span>
                                </span>
                              ) : item.status === 'low' ? (
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800 flex items-center gap-1 w-max">
                                  <span>{item.daysOfSupply}d (Low)</span>
                                </span>
                              ) : item.status === 'healthy' ? (
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 flex items-center gap-1 w-max">
                                  <span>{item.daysOfSupply > 90 ? '90+d' : `${item.daysOfSupply}d`} (Healthy)</span>
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-300 dark:border-slate-700">
                                  Idle Stock
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 font-mono font-bold text-amber-600 dark:text-amber-400">
                              {item.suggestedReorderQty > 0 ? `+${item.suggestedReorderQty} ${item.unit || 'units'}` : 'Sufficient'}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {/* Quick Adjust buttons */}
                                <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-slate-50 dark:bg-slate-800">
                                  <button
                                    onClick={() => handleQuickStockAdjust(item._id, -1)}
                                    className="px-1.5 py-0.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 font-bold"
                                    title="Decrease stock by 1"
                                  >
                                    -
                                  </button>
                                  <button
                                    onClick={() => handleQuickStockAdjust(item._id, 1)}
                                    className="px-1.5 py-0.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 font-bold"
                                    title="Increase stock by 1"
                                  >
                                    +
                                  </button>
                                </div>

                                {/* Order WhatsApp button */}
                                <button
                                  onClick={() => handleReorderWhatsApp(item)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] flex items-center gap-1 transition shadow-sm"
                                  title="Draft WhatsApp Purchase Order to Supplier"
                                >
                                  <Send className="h-3 w-3" />
                                  <span>Order PO</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}


          {/* =========================================================================
              TAB 6: INVOICES & BILL HISTORY
          ========================================================================= */}
          {activeTab === 'bills' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <FileText className="h-6 w-6 text-violet-600 dark:text-violet-400" />
                    Invoices & Receipts History ({bills.length})
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Search, filter, reprint thermal receipts, download A4 tax PDFs, duplicate orders or share via WhatsApp.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const ok = exportInvoicesToCSV(bills);
                      if (ok) addToast('Exported invoices to CSV file!', 'success');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-navy-800 border border-slate-200 dark:border-navy-700 text-slate-700 dark:text-slate-200 hover:text-violet-600 font-semibold text-xs flex items-center gap-1.5 transition shadow-sm"
                  >
                    <Download className="h-4 w-4" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              {/* Status Filters & Search Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-sm">
                <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
                  {['All', 'Paid', 'Unpaid', 'Partial', 'Cancelled'].map(status => (
                    <button
                      key={status}
                      onClick={() => setInvoiceStatusFilter(status)}
                      className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap ${
                        invoiceStatusFilter === status
                          ? 'bg-violet-600 text-white shadow-sm'
                          : 'bg-slate-100 dark:bg-navy-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      {status} {status === 'All' ? `(${bills.length})` : `(${bills.filter(b => (status === 'Cancelled' ? b.status === 'Cancelled' : b.paymentStatus === status && b.status !== 'Cancelled')).length})`}
                    </button>
                  ))}
                </div>

                <div className="relative min-w-[200px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search invoice #, customer..."
                    value={invoiceSearchQuery}
                    onChange={(e) => setInvoiceSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-navy-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-violet-500"
                  />
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-navy-900/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-navy-700">
                      <tr>
                        <th className="py-2.5 px-3">Invoice #</th>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Customer</th>
                        <th className="py-2.5 px-3">Amount</th>
                        <th className="py-2.5 px-3">Payment</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-navy-700/50">
                      {bills
                        .filter(b => {
                          if (invoiceStatusFilter !== 'All') {
                            if (invoiceStatusFilter === 'Cancelled') {
                              if (b.status !== 'Cancelled') return false;
                            } else {
                              if (b.paymentStatus !== invoiceStatusFilter || b.status === 'Cancelled') return false;
                            }
                          }
                          if (invoiceSearchQuery) {
                            const q = invoiceSearchQuery.toLowerCase();
                            return (
                              (b.invoiceNumber || '').toLowerCase().includes(q) ||
                              (b.customerName || '').toLowerCase().includes(q) ||
                              (b.customerMobile || '').includes(q)
                            );
                          }
                          return true;
                        })
                        .map(b => (
                          <tr key={b._id} className="hover:bg-slate-50 dark:hover:bg-navy-900/40">
                            <td className="py-2.5 px-3 font-mono font-bold text-violet-600 dark:text-violet-400">{b.invoiceNumber}</td>
                            <td className="py-2.5 px-3 text-slate-500">{new Date(b.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</td>
                            <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">{b.customerName}</td>
                            <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">₹{b.totalAmount}</td>
                            <td className="py-2.5 px-3">{b.paymentMethod}</td>
                            <td className="py-2.5 px-3">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                b.status === 'Cancelled' ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 line-through' :
                                b.paymentStatus === 'Paid' ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400' :
                                b.paymentStatus === 'Partial' ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400' :
                                'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'
                              }`}>
                                {b.status === 'Cancelled' ? 'Cancelled' : b.paymentStatus}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => setReceiptInvoice(b)}
                                  className="px-2.5 py-1 rounded-lg bg-violet-50 dark:bg-violet-950 text-violet-600 dark:text-violet-300 font-bold hover:bg-violet-100 transition text-[11px]"
                                  title="Print or preview thermal receipt"
                                >
                                  Print
                                </button>
                                <button
                                  onClick={() => handleDuplicateInvoice(b)}
                                  className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-navy-900 text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-200 transition text-[11px]"
                                  title="Clone this order into active cart"
                                >
                                  Clone
                                </button>
                                <button
                                  onClick={() => setDeleteInvoiceModal({ isOpen: true, invoice: b, loading: false })}
                                  className="p-1 rounded-lg text-slate-400 hover:text-rose-500 transition"
                                  title="Delete invoice and restore stock"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 7: QUOTATIONS & ESTIMATES
          ========================================================================= */}
          {activeTab === 'quotations' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <FileCheck className="h-6 w-6 text-violet-600 dark:text-violet-400" />
                    Quotations & Proforma Estimates
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Create price quotes and convert them into finalized bills in 1 click.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {quotations.map(q => (
                  <div key={q._id} className="p-5 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-xs text-violet-600 dark:text-violet-400">{q.quotationNumber}</span>
                      <span className="text-[11px] text-slate-400">Valid until {q.validUntil}</span>
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">{q.customerName}</h3>
                      <p className="text-xs text-slate-500">{q.customerMobile} • {q.itemsCount} line items</p>
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-navy-700 flex items-center justify-between">
                      <span className="text-lg font-black text-slate-900 dark:text-white">₹{q.totalAmount.toLocaleString('en-IN')}</span>
                      <button
                        onClick={() => handleConvertQuotationToBill(q)}
                        className="px-3.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs transition shadow-glow-violet flex items-center gap-1.5"
                      >
                        <Zap className="h-3.5 w-3.5" />
                        <span>Convert to Bill</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 8: CUSTOMERS & UDHAAR LEDGER
          ========================================================================= */}
          {activeTab === 'customers' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Users className="h-6 w-6 text-violet-600 dark:text-violet-400" />
                    Customer Directory & Udhaar Ledger
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Track customer credit balances, payment histories, and contact info.
                  </p>
                </div>
                <button
                  onClick={() => {
                    const ok = exportCustomersToCSV(customers);
                    if (ok) addToast('Exported customer ledger to CSV file!', 'success');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-navy-800 border border-slate-200 dark:border-navy-700 text-slate-700 dark:text-slate-200 hover:text-violet-600 font-semibold text-xs flex items-center gap-1.5 transition shadow-sm"
                >
                  <Download className="h-4 w-4" />
                  <span>Export Ledger CSV</span>
                </button>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-navy-900/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-navy-700">
                      <tr>
                        <th className="py-2.5 px-3">Customer Name</th>
                        <th className="py-2.5 px-3">Mobile</th>
                        <th className="py-2.5 px-3">Address</th>
                        <th className="py-2.5 px-3">Outstanding Udhaar</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-navy-700/50">
                      {customers.map(c => (
                        <tr key={c._id} className="hover:bg-slate-50 dark:hover:bg-navy-900/40">
                          <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{c.name}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">{c.mobile || '-'}</td>
                          <td className="py-2.5 px-3 text-slate-500 truncate max-w-xs">{c.address || '-'}</td>
                          <td className="py-2.5 px-3 font-bold text-amber-600 dark:text-amber-400">
                            ₹{Number(c.pendingCredit || 0).toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {Number(c.pendingCredit || 0) > 0 && (
                              <div className="flex items-center justify-end gap-1.5">
                                <a
                                  href={`https://wa.me/${(c.mobile || '').replace(/\D/g, '')}?text=${encodeURIComponent(
                                    `🙏 Namaste ${c.name} ji,\nAapke store *${selectedStore?.name || 'Hamari Dukan'}* par kul *${currency}${c.pendingCredit}* ka Udhaar balance baaki hai.\nKripya shighra bhugtan karein.\n` +
                                    (selectedStore?.upiId ? `💳 UPI ID: ${selectedStore.upiId}\n\n` : '') +
                                    `Dhanyawad!\n_${selectedStore?.name || 'VoiceBill AI'}_`
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900 transition flex items-center gap-1 text-[11px]"
                                  title="Send WhatsApp payment reminder"
                                >
                                  <Share2 className="h-3 w-3" />
                                  <span>Reminder</span>
                                </a>
                                <button
                                  onClick={() => {
                                    setPayUdhaarCustomer(c);
                                    setPayUdhaarAmount(String(c.pendingCredit));
                                    setShowPayUdhaarModal(true);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-violet-50 dark:bg-violet-950 text-violet-600 dark:text-violet-300 font-bold hover:bg-violet-100 transition"
                                >
                                  Pay
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 9: SUPPLIERS DIRECTORY
          ========================================================================= */}
          {activeTab === 'suppliers' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Truck className="h-6 w-6 text-violet-600 dark:text-violet-400" />
                    Suppliers & Purchase Vendors
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Manage restock distributors, contact persons, and pending wholesale payables.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {suppliers.map(s => (
                  <div key={s._id} className="p-5 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-violet-50 dark:bg-violet-950 text-violet-600 dark:text-violet-300">
                        {s.category}
                      </span>
                      <span className="text-xs font-bold text-rose-500">
                        Payable: ₹{s.pendingPayable.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{s.name}</h3>
                      <p className="text-xs text-slate-500">{s.contactPerson} • {s.mobile}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 10: EXPENSES & CASHFLOW
          ========================================================================= */}
          {activeTab === 'expenses' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Wallet className="h-6 w-6 text-violet-600 dark:text-violet-400" />
                    Expenses & Operating Profit
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Record operating costs (Rent, Salaries, Utilities) to measure true net profit.
                  </p>
                </div>
                <button
                  onClick={() => {
                    const ok = exportExpensesToCSV(expenses);
                    if (ok) addToast('Exported expenses to CSV file!', 'success');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-navy-800 border border-slate-200 dark:border-navy-700 text-slate-700 dark:text-slate-200 hover:text-violet-600 font-semibold text-xs flex items-center gap-1.5 transition shadow-sm"
                >
                  <Download className="h-4 w-4" />
                  <span>Export Expenses CSV</span>
                </button>
                <button
                  onClick={() => setShowAddExpenseModal(true)}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs shadow-glow-violet transition flex items-center gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  <span>Log New Expense</span>
                </button>
              </div>

              {/* Profit Indicator Card */}
              <div className="p-5 rounded-2xl bg-gradient-to-r from-navy-950 to-navy-900 text-white border border-navy-800 shadow-xl grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <span className="text-xs text-slate-400 uppercase font-bold">Revenue This Month</span>
                  <div className="text-2xl font-black text-white mt-1">₹{Number(analytics?.monthSales || 0).toLocaleString('en-IN')}</div>
                </div>
                <div>
                  <span className="text-xs text-slate-400 uppercase font-bold">Total Expenses Logged</span>
                  <div className="text-2xl font-black text-rose-400 mt-1">₹{expenses.reduce((s, e) => s + Number(e.amount || 0), 0).toLocaleString('en-IN')}</div>
                </div>
                <div>
                  <span className="text-xs text-slate-400 uppercase font-bold">Estimated Net Operating Profit</span>
                  <div className="text-2xl font-black text-emerald-400 mt-1">
                    ₹{(Number(analytics?.monthSales || 0) - expenses.reduce((s, e) => s + Number(e.amount || 0), 0)).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {/* Expenses List */}
              <div className="p-5 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-navy-900/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-navy-700">
                      <tr>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3">Description</th>
                        <th className="py-2.5 px-3">Payment Mode</th>
                        <th className="py-2.5 px-3">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-navy-700/50">
                      {expenses.map(e => (
                        <tr key={e._id} className="hover:bg-slate-50 dark:hover:bg-navy-900/40">
                          <td className="py-2.5 px-3 text-slate-500">{new Date(e.date || e.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</td>
                          <td className="py-2.5 px-3 font-semibold text-violet-600 dark:text-violet-400">{e.category}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">{e.description}</td>
                          <td className="py-2.5 px-3">{e.paymentMethod || 'Cash'}</td>
                          <td className="py-2.5 px-3 font-bold text-rose-500">₹{Number(e.amount).toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 11: REPORTS & GST ANALYTICS
          ========================================================================= */}
          {activeTab === 'reports' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <BarChart3 className="h-6 w-6 text-violet-600 dark:text-violet-400" />
                    GST & Financial Reports
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Tax summary breakdown for GSTR-1, payment distribution, and sales export.
                  </p>
                </div>
              </div>

              {/* GST Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft">
                  <span className="text-xs text-slate-500 font-semibold">TOTAL GST COLLECTED</span>
                  <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">₹{Number(analytics?.taxSummary?.totalTax || 0).toLocaleString('en-IN')}</div>
                </div>
                <div className="p-4 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft">
                  <span className="text-xs text-slate-500 font-semibold">CGST (INTRA-STATE)</span>
                  <div className="text-2xl font-black text-violet-600 dark:text-violet-400 mt-1">₹{Number(analytics?.taxSummary?.cgst || 0).toLocaleString('en-IN')}</div>
                </div>
                <div className="p-4 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft">
                  <span className="text-xs text-slate-500 font-semibold">SGST (INTRA-STATE)</span>
                  <div className="text-2xl font-black text-violet-600 dark:text-violet-400 mt-1">₹{Number(analytics?.taxSummary?.sgst || 0).toLocaleString('en-IN')}</div>
                </div>
                <div className="p-4 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft">
                  <span className="text-xs text-slate-500 font-semibold">IGST (INTER-STATE)</span>
                  <div className="text-2xl font-black text-blue-500 mt-1">₹{Number(analytics?.taxSummary?.igst || 0).toLocaleString('en-IN')}</div>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 12: BILLMATE AI COPILOT
          ========================================================================= */}
          {activeTab === 'billmate' && (
            <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="h-6 w-6 text-violet-600 dark:text-violet-400" />
                    BillMate AI Assistant
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Ask natural questions in Hindi or English, inspect business facts, and log expenses.
                  </p>
                </div>
              </div>

              {/* Chat Container */}
              <div className="rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft flex flex-col h-[520px] overflow-hidden">
                {/* Chat Messages */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                  {billmateMessages.map(msg => (
                    <div 
                      key={msg.id} 
                      className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      {msg.sender === 'ai' && (
                        <div className="h-8 w-8 min-w-8 rounded-full bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center text-white text-xs font-bold shadow-glow-violet">
                          <Sparkles className="h-4 w-4" />
                        </div>
                      )}
                      <div className={`p-3.5 rounded-2xl text-xs sm:text-sm max-w-lg leading-relaxed ${
                        msg.sender === 'user'
                          ? 'bg-violet-600 text-white rounded-tr-none'
                          : 'bg-slate-100 dark:bg-navy-900 text-slate-800 dark:text-slate-100 rounded-tl-none whitespace-pre-line'
                      }`}>
                        {msg.text}
                      </div>
                    </div>
                  ))}
                  {billmateLoading && (
                    <div className="flex gap-3 justify-start items-center text-xs text-slate-400">
                      <div className="h-8 w-8 rounded-full bg-violet-600 text-white flex items-center justify-center animate-pulse">
                        <Sparkles className="h-4 w-4" />
                      </div>
                      <span>BillMate AI is analyzing your store records...</span>
                    </div>
                  )}
                  <div ref={billmateScrollRef} />
                </div>

                {/* Pre-built Prompt Chips */}
                <div className="p-2.5 border-t border-slate-100 dark:border-navy-700 bg-slate-50 dark:bg-navy-950/60 flex items-center gap-2 overflow-x-auto text-xs">
                  <button
                    onClick={() => handleSendBillmateMessage('How much did I sell today?')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 hover:border-violet-500 whitespace-nowrap transition"
                  >
                    💬 Today's sales?
                  </button>
                  <button
                    onClick={() => handleSendBillmateMessage('How much did I earn this month?')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 hover:border-violet-500 whitespace-nowrap transition"
                  >
                    💰 Month's Profit?
                  </button>
                  <button
                    onClick={() => handleSendBillmateMessage('Predict next month revenue')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 hover:border-violet-500 whitespace-nowrap transition"
                  >
                    🎯 Predict Next Month?
                  </button>
                  <button
                    onClick={() => handleSendBillmateMessage('Which products generated the most revenue?')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 hover:border-violet-500 whitespace-nowrap transition"
                  >
                    📈 Top products?
                  </button>
                  <button
                    onClick={() => handleSendBillmateMessage('Show customers with outstanding payments')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 hover:border-violet-500 whitespace-nowrap transition"
                  >
                    👥 Pending Udhaar?
                  </button>
                  <button
                    onClick={() => handleSendBillmateMessage('Show my top 5 customers')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 hover:border-violet-500 whitespace-nowrap transition"
                  >
                    💎 Top 5 Customers?
                  </button>
                  <button
                    onClick={() => handleSendBillmateMessage('Recommend payment follow-ups')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 hover:border-violet-500 whitespace-nowrap transition"
                  >
                    📞 Who to follow up?
                  </button>
                  <button
                    onClick={() => handleSendBillmateMessage('Check low stock alerts')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 hover:border-violet-500 whitespace-nowrap transition"
                  >
                    ⚠️ Low stock?
                  </button>
                </div>

                {/* Chat Input */}
                <div className="p-3 border-t border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Ask BillMate anything about your sales, inventory, or expenses..."
                    value={billmateInput}
                    onChange={(e) => setBillmateInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSendBillmateMessage();
                    }}
                    className="flex-1 px-4 py-2 rounded-xl text-xs sm:text-sm bg-slate-100 dark:bg-navy-800 border border-slate-200 dark:border-navy-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                  <button
                    onClick={() => handleSendBillmateMessage()}
                    disabled={billmateLoading || !billmateInput.trim()}
                    className="p-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold transition shadow-glow-violet disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 13: STAFF & PERMISSIONS MATRIX
          ========================================================================= */}
          {activeTab === 'staff' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Shield className="h-6 w-6 text-violet-600 dark:text-violet-400" />
                    Staff Accounts & Role Permissions
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Granular role security for Owners, Managers, Cashiers, and Accountants.
                  </p>
                </div>
              </div>

              {/* Roles Matrix Table */}
              <div className="p-5 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-navy-900/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-2.5 px-3">Capability</th>
                      <th className="py-2.5 px-3 text-center">Owner</th>
                      <th className="py-2.5 px-3 text-center">Manager</th>
                      <th className="py-2.5 px-3 text-center">Cashier</th>
                      <th className="py-2.5 px-3 text-center">Accountant</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-navy-700/50">
                    {[
                      { cap: 'Create Voice & Manual Invoices', o: true, m: true, c: true, a: false },
                      { cap: 'Edit Prices & Add Products', o: true, m: true, c: false, a: false },
                      { cap: 'Adjust Inventory & Stock', o: true, m: true, c: false, a: false },
                      { cap: 'Apply Custom Discounts', o: true, m: true, c: true, a: false },
                      { cap: 'View Net Profit & Financials', o: true, m: false, c: false, a: true },
                      { cap: 'Cancel or Void Invoices', o: true, m: true, c: false, a: false },
                      { cap: 'Switch 12 Business Profiles', o: true, m: false, c: false, a: false }
                    ].map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-navy-900/40">
                        <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">{row.cap}</td>
                        <td className="py-2.5 px-3 text-center">{row.o ? <Check className="h-4 w-4 text-emerald-500 mx-auto" /> : <X className="h-4 w-4 text-slate-300 mx-auto" />}</td>
                        <td className="py-2.5 px-3 text-center">{row.m ? <Check className="h-4 w-4 text-emerald-500 mx-auto" /> : <X className="h-4 w-4 text-slate-300 mx-auto" />}</td>
                        <td className="py-2.5 px-3 text-center">{row.c ? <Check className="h-4 w-4 text-emerald-500 mx-auto" /> : <X className="h-4 w-4 text-slate-300 mx-auto" />}</td>
                        <td className="py-2.5 px-3 text-center">{row.a ? <Check className="h-4 w-4 text-emerald-500 mx-auto" /> : <X className="h-4 w-4 text-slate-300 mx-auto" />}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 14: UNIVERSAL BUSINESS SETTINGS & HARDWARE CONFIG
          ========================================================================= */}
          {activeTab === 'settings' && (
            <SettingsHub
              store={selectedStore}
              onUpdateStore={(updated) => setSelectedStore(updated)}
              token={token}
              addToast={addToast}
              soundEnabled={soundEnabled}
              setSoundEnabled={setSoundEnabled}
              talkbackEnabled={talkbackEnabled}
              setTalkbackEnabled={setTalkbackEnabled}
              voiceLang={voiceLang}
              setVoiceLang={setVoiceLang}
              currency={currency}
              setCurrency={setCurrency}
              onOpenTemplateModal={() => setShowTemplateModal(true)}
              bills={bills}
              expenses={expenses}
            />
          )}

          {/* =========================================================================
              TAB 15: HELP & KEYBOARD SHORTCUTS
          ========================================================================= */}
          {activeTab === 'help' && (
            <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <HelpCircle className="h-6 w-6 text-violet-600 dark:text-violet-400" />
                    Help, Shortcuts & Speech Guide
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Master voice commands and keyboard shortcuts for lightning-fast counter billing.
                  </p>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 shadow-card-soft space-y-4">
                <h3 className="text-sm font-bold text-violet-600 dark:text-violet-400">Voice Billing Shortcuts</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-navy-700">
                    <strong>Ctrl + B:</strong> Jump immediately to Voice Billing workspace
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-navy-700">
                    <strong>Ctrl + M:</strong> Jump to Manual Touch POS screen
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-navy-700">
                    <strong>Ctrl + K:</strong> Instant focus on product search
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-navy-700">
                    <strong>Esc:</strong> Close any open modal / receipt preview
                  </div>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>

      {/* 4. MODALS & PREVIEWS */}

      {/* 12 Industry Profile Selector Modal */}
      <TemplateSelectorModal
        isOpen={showTemplateModal}
        onClose={() => setShowTemplateModal(false)}
        currentCategory={selectedStore?.category}
        onApplyTemplate={handleApplyTemplate}
        isLoading={templateLoading}
      />

      {/* Help & Shortcuts Modal */}
      <HelpShortcutsModal
        isOpen={showHelpModal}
        onClose={() => setShowHelpModal(false)}
      />

      {/* Receipt Preview Modal (Thermal & A4) */}
      {receiptInvoice && (
        <ThermalReceipt
          invoice={receiptInvoice}
          store={selectedStore}
          onClose={() => setReceiptInvoice(null)}
          onNewBill={() => {
            setReceiptInvoice(null);
            setActiveTab('billing');
          }}
        />
      )}

      {/* Add Expense Modal */}
      {showAddExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-2xl max-w-md w-full p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-navy-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Record Operating Expense</h3>
              <button onClick={() => setShowAddExpenseModal(false)}><X className="h-4 w-4 text-slate-400" /></button>
            </div>
            <form onSubmit={handleCreateExpense} className="space-y-3 pt-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">Expense Category</label>
                <select
                  value={expenseForm.category}
                  onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-navy-800 border border-slate-200 dark:border-navy-700"
                >
                  {['Rent', 'Utilities', 'Salaries', 'Inventory Purchase', 'Transport', 'Marketing', 'Maintenance', 'Miscellaneous'].map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  placeholder="e.g. 500"
                  value={expenseForm.amount}
                  onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-navy-800 border border-slate-200 dark:border-navy-700"
                  required
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Description</label>
                <input
                  type="text"
                  placeholder="e.g. Electricity bill for September"
                  value={expenseForm.description}
                  onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-navy-800 border border-slate-200 dark:border-navy-700"
                  required
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-violet-600 text-white font-bold text-xs shadow-glow-violet transition mt-2"
              >
                Save Expense
              </button>
            </form>
          </div>
        </div>
      )}

      
      {/* Live Camera & Webcam Barcode Scanner Modal */}
      <CameraBarcodeScannerModal
        isOpen={showBarcodeModal}
        onClose={() => setShowBarcodeModal(false)}
        products={products}
        onBarcodeDetected={(code, matchedProduct) => {
          if (matchedProduct) {
            addItemToCart(matchedProduct, 1);
            addToast(`Scanned & Added: ${matchedProduct.name}`, 'success');
          } else {
            addItemToCart({
              name: `Scanned Item (${code})`,
              price: 50,
              barcode: code,
              quantity: 1,
              unit: 'piece',
              taxRate: 5
            }, 1);
            addToast(`Added new item with barcode ${code}`, 'info');
          }
          setShowBarcodeModal(false);
        }}
      />

      {/* Day-End Cash Drawer & Z-Report Modal */}
      <CashDrawerReconciliationModal
        isOpen={showCashDrawerModal}
        onClose={() => setShowCashDrawerModal(false)}
        store={selectedStore}
        orders={bills}
        expenses={expenses}
        activeRole={activeRole}
      />

      {/* Command Palette (Ctrl+K) */}
      <CommandPalette
        isOpen={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        darkMode={darkMode}
        toggleDarkMode={toggleDarkMode}
        onStartVoice={toggleRecording}
        onNewBill={handleClearCart}
        onOpenPriceChecker={() => setShowPriceCheckerModal(true)}
        onOpenCashDrawer={() => setShowCashDrawerModal(true)}
        onOpenTemplateModal={() => setShowTemplateModal(true)}
        onAskBillMate={(p) => {
          handleSendBillmateMessage(p);
        }}
        onExportCSV={() => {
          const ok = exportInvoicesToCSV(bills);
          if (ok) addToast('Exported invoices to CSV file!', 'success');
        }}
      />

      {/* Delete Invoice Confirmation Modal */}
      {deleteInvoiceModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-500 flex items-center justify-center mb-4">
              <Trash2 className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Delete Invoice?</h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Are you sure you want to permanently delete Invoice <strong className="text-slate-800 dark:text-slate-200">#{deleteInvoiceModal.invoice?.invoiceNumber}</strong>?
              This action will safely restore all item inventory quantities back to stock.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                onClick={() => setDeleteInvoiceModal({ isOpen: false, invoice: null, loading: false })}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteInvoice}
                disabled={deleteInvoiceModal.loading}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-600/30 transition flex items-center gap-2"
              >
                {deleteInvoiceModal.loading ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Profile & CLV Detail Modal */}
      {customerDetailModal.isOpen && customerDetailModal.customer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-violet-600 to-cyan-500 text-white font-extrabold text-lg flex items-center justify-center shadow-md">
                  {customerDetailModal.customer.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    {customerDetailModal.customer.name}
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      Number(customerDetailModal.customer.pendingCredit || 0) > 0
                        ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-700'
                        : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400'
                    }`}>
                      {Number(customerDetailModal.customer.pendingCredit || 0) > 0 ? '⚠️ Credit Due' : '⭐ Active Customer'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {customerDetailModal.customer.mobile || 'No phone recorded'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCustomerDetailModal({ isOpen: false, customer: null })}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 my-4">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <div className="text-[11px] text-slate-400 font-semibold uppercase">Pending Udhaar</div>
                <div className="text-lg font-extrabold text-amber-600 dark:text-amber-400 mt-1">
                  {currency}{Number(customerDetailModal.customer.pendingCredit || 0).toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <div className="text-[11px] text-slate-400 font-semibold uppercase">Loyalty Points</div>
                <div className="text-lg font-extrabold text-violet-600 dark:text-violet-400 mt-1">
                  {customerDetailModal.customer.loyaltyPoints || 0} pts
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 py-2 border-t border-b border-slate-100 dark:border-slate-800">
              <div><strong>Address:</strong> {customerDetailModal.customer.address || 'None provided'}</div>
              <div><strong>GSTIN:</strong> {customerDetailModal.customer.gstin || 'Unregistered Consumer'}</div>
            </div>

            <div className="mt-4">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                Billing & Invoicing History
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-48 overflow-y-auto">
                {bills.filter(b => b.customerName?.toLowerCase() === customerDetailModal.customer.name.toLowerCase() || (b.customerMobile && b.customerMobile === customerDetailModal.customer.mobile)).map(b => (
                  <div key={b._id} className="py-2 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-mono font-bold text-violet-500">#{b.invoiceNumber}</span>
                      <span className="text-slate-400 ml-2">{new Date(b.createdAt).toLocaleDateString('en-IN')}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800 dark:text-slate-100">{currency}{b.totalAmount}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        b.paymentStatus === 'Paid' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
                      }`}>
                        {b.paymentStatus}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                onClick={() => setCustomerDetailModal({ isOpen: false, customer: null })}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Voice Finalize Confirmation Modal (Never finalize financial bills silently) */}
      {showVoiceConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                <Mic className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Confirm Voice Invoice</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Review details before finalizing transaction</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Customer</span>
                <span className="font-bold text-slate-900 dark:text-white">{cartCustomerInput.name || 'Walk-in Cash Customer'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Line Items</span>
                <span className="font-bold text-slate-900 dark:text-white">{cartItems.length} item(s)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Mode</span>
                <span className="font-bold text-slate-900 dark:text-white">{paymentMethod}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between items-baseline">
                <span className="font-bold text-slate-900 dark:text-white">Grand Total</span>
                <span className="text-lg font-black text-blue-600 dark:text-blue-400">{currency}{computedTotals.grandTotal}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setShowVoiceConfirmModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Edit Cart
              </button>
              <button
                onClick={() => {
                  setShowVoiceConfirmModal(false);
                  handleFinalizeBill(false);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-sm transition flex items-center gap-1.5"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Confirm & Generate Bill</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Reactive AI Voice Dock (Displays Soundwave Ripples when recording) */}
      {isRecording && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-6 py-3.5 rounded-full bg-[#18181B]/95 border-2 border-[#EA580C] shadow-2xl backdrop-blur-xl animate-in slide-in-from-bottom duration-300">
          <div className="relative flex items-center justify-center">
            <span className="absolute -inset-2 rounded-full bg-rose-500/30 animate-ping" />
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-rose-500 to-pink-600 flex items-center justify-center text-white shadow-lg shadow-rose-500/50">
              <Mic className="h-4 w-4" />
            </div>
          </div>
          
          <div className="flex items-center gap-1 h-5 px-1">
            <span className="w-1 bg-cyan-400 rounded-full animate-bounce [animation-delay:-0.3s] h-3" />
            <span className="w-1 bg-violet-400 rounded-full animate-bounce [animation-delay:-0.15s] h-5" />
            <span className="w-1 bg-fuchsia-400 rounded-full animate-bounce h-4" />
            <span className="w-1 bg-cyan-400 rounded-full animate-bounce [animation-delay:-0.2s] h-2" />
          </div>

          <div className="max-w-xs sm:max-w-sm truncate text-xs font-medium text-white">
            {liveTranscript ? `"${liveTranscript}"` : 'Listening... Speak items or "10% discount"'}
          </div>

          <button
            onClick={toggleRecording}
            className="ml-2 px-3 py-1 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition flex items-center gap-1"
          >
            <Check className="h-3 w-3" />
            <span>Done</span>
          </button>
        </div>
      )}

      {/* Multi-Tender Split Payment Modal */}
      <SplitPaymentModal
        isOpen={showSplitModal}
        onClose={() => setShowSplitModal(false)}
        grandTotal={computedTotals.grandTotal}
        currency={currency}
        customerName={cartCustomerInput.name || cartCustomer?.name || ''}
        storeUpiId={selectedStore?.upiId || 'billing@okaxis'}
        storeName={selectedStore?.name || 'VoiceBill AI Store'}
        onConfirmSplit={(splitData) => {
          setSplitDetails(splitData);
          handleFinalizeBill(false, splitData);
        }}
      />

      {/* Instant Retail Price & Stock Checker Modal (Ctrl+P) */}
      <PriceCheckerModal
        isOpen={showPriceCheckerModal}
        onClose={() => setShowPriceCheckerModal(false)}
        products={products}
        currency={currency}
        onAddToCart={(product, qty) => {
          addItemToCart(product, qty);
          addToast(`Added ${qty}x ${product.name} to active bill`, 'success');
        }}
      />

      {/* Toast Notifications Overlay */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map(t => (
          <div
            key={t.id}
            className={`p-3.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2.5 transition-all duration-200 pointer-events-auto border ${
              t.type === 'error'
                ? 'bg-rose-900/90 text-rose-100 border-rose-700 shadow-rose-950/50'
                : t.type === 'warning'
                ? 'bg-amber-900/90 text-amber-100 border-amber-700 shadow-amber-950/50'
                : 'bg-navy-950/95 text-white border-violet-600/50 shadow-glow-violet'
            }`}
          >
            {t.type === 'error' ? (
              <AlertCircle className="h-4 w-4 text-rose-400 min-w-4" />
            ) : t.type === 'warning' ? (
              <AlertTriangle className="h-4 w-4 text-amber-400 min-w-4" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 min-w-4" />
            )}
            <span className="flex-1">{t.message}</span>
          </div>
        ))}
      </div>

    </div>
  );
}
