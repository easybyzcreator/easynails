import React, { useState, useEffect, useMemo } from 'react';
import { db, auth } from '../firebase';
import { GoogleGenAI } from "@google/genai";
import ReactMarkdown from 'react-markdown';
import { 
  collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, setDoc, 
  query, orderBy, serverTimestamp, getDocs 
} from 'firebase/firestore';
import { signInAnonymously } from 'firebase/auth';
import { Product, Order, Settings, Category, Side, CustomerRecord, Holiday, AnamneseForm, AnamneseQuestion, Professional, BlacklistRecord, WorkingHours, DaySchedule } from '../types';
import { 
  Settings as SettingsIcon, Package, History, LogOut, Plus, Trash2, Edit2, 
  Save, X, Copy, CheckCircle2, Loader2, Layers, Image as ImageIcon,
  ArrowUp, ArrowDown, ClipboardList, MessageCircle, MessageSquare, Calendar, Printer, Cake, Eye, EyeOff, Clock, CalendarOff,
  DollarSign, Coins, ChevronDown, ChevronUp, Users, User, FlaskConical,
  Scissors, Palette, Sparkles, MapPin, Globe, Sparkles as SparklesAI,
  ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Lock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn, getContrastColor, ensureVisibleColor } from '../lib/utils';
import { toast } from 'sonner';
import { DEFAULT_LOGO } from '../constants';


export default function Admin({ settings, setSettings, setIsAdmin }: { 
  settings: Settings, 
  setSettings: React.Dispatch<React.SetStateAction<Settings>>,
  setIsAdmin: React.Dispatch<React.SetStateAction<boolean>>
}) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [password, setPassword] = useState('');
  const [deptLoggedIn, setDeptLoggedIn] = useState({ 
    hair: false, makeup: false, nails: false, spa: false, clinic: false, aesthetic: false 
  });
  const [isSeeding, setIsSeeding] = useState(false);
  const [activeTab, setActiveTab] = useState<'settings' | 'orders' | 'categories' | 'sides' | 'customers' | 'holidays' | 'seo' | 'working-hours' | 'catalog' | 'anamnese' | 'professionals' | 'blacklist' | 'financeiro'>('orders');
  const [financeStartDate, setFinanceStartDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split('T')[0];
  });
  const [financeEndDate, setFinanceEndDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });
  const [financeProfFilter, setFinanceProfFilter] = useState<string>('all');
  const [financeStatusFilter, setFinanceStatusFilter] = useState<'all' | 'completed' | 'pending_confirmed'>('completed');
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [blacklist, setBlacklist] = useState<BlacklistRecord[]>([]);
  const [isEditingProfessional, setIsEditingProfessional] = useState<Professional | null>(null);
  const [profDeptFilter, setProfDeptFilter] = useState<'all' | 'hair' | 'makeup' | 'nails' | 'spa' | 'clinic' | 'aesthetic'>('all');
  const [newProfessional, setNewProfessional] = useState<Omit<Professional, 'id'>>({
    name: '',
    departments: [],
    order: 0,
    deptOrder: {},
    isActive: true,
    avatar: ''
  });
  const [isEditingBlacklist, setIsEditingBlacklist] = useState<BlacklistRecord | null>(null);
  const [newBlacklist, setNewBlacklist] = useState<Omit<BlacklistRecord, 'id' | 'createdAt'>>({
    phone: '',
    email: '',
    reason: ''
  });
  const [orderProfessionalFilter, setOrderProfessionalFilter] = useState<string>('all');
  const [isManualBooking, setIsManualBooking] = useState(false);
  const [selectedProfessionalId, setSelectedProfessionalId] = useState<string>('');
  const [workingHoursProfessionalId, setWorkingHoursProfessionalId] = useState<string>('studio');
  const [editingProfHoursId, setEditingProfHoursId] = useState<string | null>(null);
  const [isEditingStudio, setIsEditingStudio] = useState(false);
  const [isOpeningSlot, setIsOpeningSlot] = useState(false);
  const [openingSlotProfId, setOpeningSlotProfId] = useState<string | null>(null);
  const [newExtraSlot, setNewExtraSlot] = useState({
    date: new Date().toISOString().split('T')[0],
    start: '',
    end: ''
  });

  const activeDepartments = useMemo(() => [
    { id: 'nails', label: settings.nailsLabel || 'Unhas', show: true }
  ].filter(d => d.show), [settings]);

  const getDeptLabel = (deptKey?: string) => {
    if (!deptKey) return 'Geral';
    const active = [
      { id: 'hair', label: settings.hairLabel || 'Cabelo' },
      { id: 'makeup', label: settings.makeupLabel || 'Maquiagem' },
      { id: 'nails', label: settings.nailsLabel || 'Unhas' },
      { id: 'spa', label: settings.spaLabel || 'Spa' },
      { id: 'clinic', label: settings.clinicLabel || 'Clinic' },
      { id: 'aesthetic', label: settings.aestheticLabel || 'Estética' }
    ].find(d => d.id === deptKey);
    return active ? active.label : deptKey;
  };

  const handleUpdateWorkingHours = async (day: keyof WorkingHours, schedule: any) => {
    try {
      if (workingHoursProfessionalId === 'studio') {
        const studioHours = { ...(settings.hairWorkingHours || {}) };
        (studioHours as any)[day] = schedule;
        setSettings({ 
          ...settings, 
          hairWorkingHours: studioHours as any,
          makeupWorkingHours: studioHours as any,
          nailsWorkingHours: studioHours as any,
          spaWorkingHours: studioHours as any,
          clinicWorkingHours: studioHours as any,
          aestheticWorkingHours: studioHours as any,
          workingHours: studioHours as any
        });
      } else {
        const prof = professionals.find(p => p.id === workingHoursProfessionalId);
        if (prof) {
          const profHours = { ...(prof.workingHours || {}) };
          (profHours as any)[day] = schedule;
          await updateDoc(doc(db, 'profissionais', prof.id), { workingHours: profHours });
          toast.success(`Horário de ${prof.name} atualizado!`);
        }
      }
    } catch (err) {
      console.error(err);
      toast.error('Erro ao atualizar horário');
    }
  };

  const getDaySchedule = (day: keyof WorkingHours) => {
    if (workingHoursProfessionalId === 'studio') {
      return settings.hairWorkingHours?.[day] || { isOpen: true, start: '09:00', end: '18:00' };
    } else {
      const prof = professionals.find(p => p.id === workingHoursProfessionalId);
      return prof?.workingHours?.[day] || settings.hairWorkingHours?.[day] || { isOpen: true, start: '09:00', end: '18:00' };
    }
  };

  const handleAddProfessional = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!newProfessional.name) return;
      if (isEditingProfessional) {
        // Ensure all currently selected departments have an order if they don't yet
        const currentDeptOrder = newProfessional.deptOrder || {};
        newProfessional.departments.forEach(d => {
          if (currentDeptOrder[d] === undefined) {
             const deptProfs = professionals.filter(p => p.departments.includes(d) && p.id !== isEditingProfessional.id);
             const maxOrder = deptProfs.length > 0 ? Math.max(...deptProfs.map(p => p.deptOrder?.[d] ?? p.order ?? 0)) : -1;
             currentDeptOrder[d] = maxOrder + 1;
          }
        });
        await updateDoc(doc(db, 'profissionais', isEditingProfessional.id), { ...newProfessional, deptOrder: currentDeptOrder });
        toast.success('Profissional atualizada!');
      } else {
        const nextOrder = professionals.length > 0 ? professionals[professionals.length - 1].order + 1 : 0;
        
        // Initial dept orders
        const deptOrder: Record<string, number> = {};
        newProfessional.departments.forEach(d => {
          const deptProfs = professionals.filter(p => p.departments.includes(d));
          const maxOrder = deptProfs.length > 0 ? Math.max(...deptProfs.map(p => p.deptOrder?.[d] ?? p.order ?? 0)) : -1;
          deptOrder[d] = maxOrder + 1;
        });

        await addDoc(collection(db, 'profissionais'), { 
          ...newProfessional, 
          order: nextOrder, 
          deptOrder,
          createdAt: serverTimestamp() 
        });
        toast.success('Profissional adicionada!');
      }
      setIsEditingProfessional(null);
      setNewProfessional({ name: '', departments: [], order: 0, deptOrder: {}, isActive: true, avatar: '' });
    } catch (err) {
      toast.error('Erro ao salvar profissional');
    }
  };

  const handleAddBlacklist = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!newBlacklist.phone) return;
      if (isEditingBlacklist) {
        await updateDoc(doc(db, 'blacklist', isEditingBlacklist.id), newBlacklist);
      } else {
        await addDoc(collection(db, 'blacklist'), { ...newBlacklist, createdAt: serverTimestamp() });
      }
      setIsEditingBlacklist(null);
      setNewBlacklist({ phone: '', email: '', reason: '' });
      toast.success('Blacklist atualizada!');
    } catch (err) {
      toast.error('Erro ao salvar');
    }
  };
  const [newAnamneseForm, setNewAnamneseForm] = useState<Partial<AnamneseForm>>({ title: '', questions: [], department: 'nails' });
  const [anamneseForms, setAnamneseForms] = useState<AnamneseForm[]>([]);
  const [isEditingAnamnese, setIsEditingAnamnese] = useState<AnamneseForm | null>(null);
  const [sides, setSides] = useState<Side[]>([]);
  const [newSide, setNewSide] = useState<Partial<Side>>({ name: '', price: 0 });
  const [isEditingSide, setIsEditingSide] = useState<Side | null>(null);
  const [sidePriceInput, setSidePriceInput] = useState('');
  
  const [customerRecords, setCustomerRecords] = useState<CustomerRecord[]>([]);
  const [horariosExtras, setHorariosExtras] = useState<any[]>([]);

  useEffect(() => {
    const unsubExtras = onSnapshot(collection(db, 'horarios_extras'), (snapshot) => {
      setHorariosExtras(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsubExtras();
  }, []);
  const [newFormula, setNewFormula] = useState('');
  const [formulaPhotos, setFormulaPhotos] = useState<string[]>([]);
  
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [isEditingProduct, setIsEditingProduct] = useState<Product | null>(null);
  const [newProduct, setNewProduct] = useState<Omit<Product, 'id'>>({
    title: '',
    description: '',
    price: 0,
    oldPrice: 0,
    duration: 0,
    gender: 'feminino',
    image: '',
    categoryId: '',
    isMeal: false,
    ingredients: '',
    allowedSides: [],
    isActive: true,
    preInstruction: '',
    postInstruction: '',
    anamneseFormId: '',
    maintenanceDays: 0,
    variations: [], 
    priceType: 'fixed',
    department: 'nails'
  });
  const [priceInput, setPriceInput] = useState('');
  const [durationHours, setDurationHours] = useState<string>('');
  const [durationMinutes, setDurationMinutes] = useState<string>('');

  const [isEditingCategory, setIsEditingCategory] = useState<Category | null>(null);
  const [newCategory, setNewCategory] = useState<{title: string, order: number, department?: 'hair' | 'makeup' | 'nails' | 'spa' | 'clinic' | 'aesthetic'}>({ title: '', order: 0, department: 'nails' });

  const [copied, setCopied] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [customerDeptFilter, setCustomerDeptFilter] = useState<'all' | 'hair' | 'makeup' | 'nails' | 'spa' | 'clinic' | 'aesthetic'>('all');
  const [orderDeptFilter, setOrderDeptFilter] = useState<'all' | 'hair' | 'makeup' | 'nails' | 'spa' | 'clinic' | 'aesthetic'>('all');
  const [showBirthdaysOnly, setShowBirthdaysOnly] = useState(false);
  const [showBatchSummary, setShowBatchSummary] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('pending');
  const [isEditingOrder, setIsEditingOrder] = useState<Order | null>(null);
  const [isEditingCustomer, setIsEditingCustomer] = useState<any | null>(null);
  const [editCustomerForm, setEditCustomerForm] = useState<any>({});
  const [editOrderForm, setEditOrderForm] = useState<Partial<Order>>({});
  const [oldPriceInput, setOldPriceInput] = useState('');
  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [newHolidayDepts, setNewHolidayDepts] = useState<('all' | 'hair' | 'makeup' | 'nails' | 'spa' | 'clinic' | 'aesthetic')[]>(['all']);

  const [isOpeningGap, setIsOpeningGap] = useState<Order | null>(null);
  const [gapInput, setGapInput] = useState({ start: '', end: '' });

  const currentDepartment = undefined;
  const [expandedOrders, setExpandedOrders] = useState<string[]>([]);
  const [expandedCustomers, setExpandedCustomers] = useState<string[]>([]);
  const [isAttendingOrder, setIsAttendingOrder] = useState<Order | null>(null);
  const [isGeneratingSEO, setIsGeneratingSEO] = useState(false);
  const [reminderMode, setReminderMode] = useState<'today' | '48h' | null>(null);
  const [attendingStep, setAttendingStep] = useState(1);
  const [showGiftVoucher, setShowGiftVoucher] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  const uniqueCustomers = useMemo(() => {
    const customerMap = new Map<string, {
      name: string;
      phone: string;
      instagram?: string;
      email: string;
      birthday: string;
      address: string;
      orderLanguage?: string;
      lastOrder: any;
      totalOrders: number;
      departments: Set<string>;
    }>();

    orders.forEach(order => {
      const key = (order.phone || order.email || order.customerName).toLowerCase();
      const orderDepts = order.items?.map(i => i.department).filter(Boolean) || [];

      if (!customerMap.has(key)) {
        customerMap.set(key, {
          name: order.customerName,
          phone: order.phone,
          instagram: order.instagram,
          email: order.email,
          birthday: order.birthday,
          address: order.address,
          orderLanguage: order.orderLanguage,
          lastOrder: order.createdAt,
          totalOrders: 1,
          departments: new Set(orderDepts as string[])
        });
      } else {
        const existing = customerMap.get(key)!;
        existing.totalOrders += 1;
        orderDepts.forEach(d => existing.departments.add(d as string));
        if (order.createdAt?.toDate && existing.lastOrder?.toDate) {
          if (order.createdAt.toDate() > existing.lastOrder.toDate()) {
            existing.lastOrder = order.createdAt;
            existing.name = order.customerName;
            existing.instagram = order.instagram;
            existing.birthday = order.birthday;
            existing.address = order.address;
            existing.orderLanguage = order.orderLanguage;
          }
        }
      }
    });

    return Array.from(customerMap.values());
  }, [orders]);

  const retornoItems = useMemo(() => {
    const completedOrders = orders.filter(o => o.status === 'completed');
    const items: {
      orderId: string;
      customerName: string;
      phone: string;
      procedure: string;
      lastDate: Date;
      daysSince: number;
      maintenanceDays: number;
      expiryDate: Date;
      reminderDate: Date;
    }[] = [];

    completedOrders.forEach(order => {
      let orderDate: Date | null = null;
      if (order.createdAt?.toDate) {
        orderDate = order.createdAt.toDate();
        orderDate.setHours(0, 0, 0, 0);
      } else if (order.pickupDate) {
        orderDate = parseDateString(order.pickupDate, order.orderLanguage || settings.language || 'pt');
      }
      
      if (!orderDate) return;

      order.items.forEach(item => {
        const product = products.find(p => p.title === item.title || p.id === item.productId);
        const mDays = product?.maintenanceDays || 30;
        const reminderDay = Math.max(1, mDays - 5);

        const now = new Date();
        now.setHours(0, 0, 0, 0);
        const diffTime = now.getTime() - orderDate!.getTime();
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        // We show reminders that are between reminderDay and the expiry
        if (diffDays >= reminderDay && diffDays <= mDays + 2) {
          const expiryDate = new Date(orderDate!);
          expiryDate.setDate(expiryDate.getDate() + mDays);
          
          const reminderDate = new Date(orderDate!);
          reminderDate.setDate(reminderDate.getDate() + reminderDay);

          items.push({
            orderId: order.id,
            customerName: order.customerName,
            phone: order.phone,
            procedure: item.title,
            lastDate: orderDate!,
            daysSince: diffDays,
            maintenanceDays: mDays,
            expiryDate,
            reminderDate
          });
        }
      });
    });

    return items.sort((a, b) => b.daysSince - a.daysSince);
  }, [orders, products, settings.language]);

  const calendarWeek = useMemo(() => {
    const start = new Date(calendarDate);
    const day = start.getDay();
    const diff = start.getDate() - day;
    const sunday = new Date(start.setDate(diff));
    sunday.setHours(0, 0, 0, 0);
    
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(sunday);
      d.setDate(d.getDate() + i);
      return d;
    });
  }, [calendarDate]);

  const slugify = (text: string) => {
    return text
      .toString()
      .toLowerCase()
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '-')
      .replace(/[^\w-]+/g, '')
      .replace(/--+/g, '-');
  };

  const handleBrandNameChange = (name: string) => {
    setSettings(prev => ({
      ...prev,
      brandName: name,
      slug: slugify(name)
    }));
  };

  const handleWhatsappChange = (value: string) => {
    const digits = value.replace(/\D/g, '');
    let formatted = digits;
    
    // USA: (XXX) XXX-XXXX
    if (digits.length <= 10) {
      formatted = digits.replace(/^(\d{3})(\d)/g, '($1) $2');
      formatted = formatted.replace(/(\d{3})(\d)/, '$1-$2');
    } else {
      formatted = digits.slice(0, 10).replace(/^(\d{3})(\d)/g, '($1) $2');
      formatted = formatted.replace(/(\d{3})(\d)/, '$1-$2');
    }
    
    setSettings(prev => ({ ...prev, whatsappNumber: formatted }));
  };

  useEffect(() => {
    if (!isLoggedIn) return;
    setLoading(true);

    const unsubProducts = onSnapshot(query(collection(db, 'produtos'), orderBy('title')), (snapshot) => {
      setProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
      setLoading(false);
    });

    const unsubCategories = onSnapshot(query(collection(db, 'categorias'), orderBy('order', 'asc')), (snapshot) => {
      setCategories(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Category)));
    });

    const unsubOrders = onSnapshot(query(collection(db, 'pedidos'), orderBy('createdAt', 'desc')), (snapshot) => {
      setOrders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order)));
    });

    const unsubSides = onSnapshot(collection(db, 'acompanhamentos'), (snapshot) => {
      setSides(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Side)));
    });

    const unsubRecords = onSnapshot(collection(db, 'clientes_historico'), (snapshot) => {
      setCustomerRecords(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CustomerRecord)));
    });

    const unsubForms = onSnapshot(collection(db, 'anamnese_forms'), (snapshot) => {
      setAnamneseForms(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AnamneseForm)));
    });

    const unsubProfessionals = onSnapshot(query(collection(db, 'profissionais'), orderBy('order', 'asc')), (snapshot) => {
      setProfessionals(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Professional)));
    });

    const unsubBlacklist = onSnapshot(collection(db, 'blacklist'), (snapshot) => {
      setBlacklist(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as BlacklistRecord)));
    });

    return () => {
      unsubProducts();
      unsubCategories();
      unsubOrders();
      unsubSides();
      unsubRecords();
      unsubForms();
      unsubProfessionals();
      unsubBlacklist();
    };
  }, [isLoggedIn]);

  const handleDeptLogin = () => {};
  
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const correctPassword = settings?.adminPassword || 'admin123';
    if (password === correctPassword) {
      try {
        await signInAnonymously(auth);
        setIsLoggedIn(true);
        toast.success('Login successful!');
      } catch (error) {
        console.error('Error authenticating with Firebase:', error);
        toast.error('Error connecting to server. Please try again.');
      }
    } else {
      toast.error('Incorrect password!');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, callback: (base64: string) => void, isGallery: boolean = false) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const img = new Image();
        img.src = reader.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const MAX_WIDTH = isGallery ? 800 : 1200;
          const MAX_HEIGHT = isGallery ? 800 : 1200;
          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL('image/jpeg', isGallery ? 0.5 : 0.7);
          callback(compressedBase64);
        };
      };
      reader.readAsDataURL(file);
    }
  };

  const saveSettings = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      // Remover campos undefined que podem dar erro no Firestore
      const cleanSettings = JSON.parse(JSON.stringify(settings));
      await setDoc(doc(db, 'configuracoes', 'geral'), cleanSettings);
      toast.success('Configurações salvas com sucesso!');
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      console.error('Error saving settings:', err);
      toast.error('Erro ao salvar: ' + (err.message || 'Verifique as permissões'));
    } finally {
      setTimeout(() => setIsSaving(false), 500);
    }
  };

  const generateSEO = async () => {
    if (!settings.businessDescription) {
      toast.error('Please describe your business first.');
      return;
    }
    setIsGeneratingSEO(true);
    try {
      const ai = new GoogleGenAI({ apiKey: (process.env as any).GEMINI_API_KEY });
      const prompt = `
        You are a senior SEO and digital marketing expert for beauty salons.
        Based on the business description below, provide a complete SEO report in English.
        
        Business Description: ${settings.businessDescription}
        
        The report must include:
        1. 10 High-volume, low-difficulty keywords.
        2. One irresistible Title Tag suggestion.
        3. One optimized Meta-Description.
        4. Content tips for blog/social media to attract local clients.
        5. Tips on how to optimize results in Google Business Profile (Google My Business).
        
        Format the result in elegant Markdown, using headers, lists, and bold.
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
      });

      if (response.text) {
        const newReport = {
          id: Date.now().toString(),
          date: new Date().toLocaleString('en-US'),
          businessDescription: settings.businessDescription,
          analysis: response.text
        };
        const newSettings = { 
          ...settings, 
          seoAnalysis: response.text, 
          seoHistory: [newReport, ...(settings.seoHistory || [])]
        };
        setSettings(newSettings);
        await setDoc(doc(db, 'configuracoes', 'geral'), newSettings);
        toast.success('SEO report generated successfully!');
      }
    } catch (error) {
      console.error('Error generating SEO:', error);
      toast.error('Failed to generate SEO report. Check your connection.');
    } finally {
      setIsGeneratingSEO(false);
    }
  };

  const deleteSEOReport = async (reportId: string) => {
    const newHistory = settings.seoHistory?.filter(r => r.id !== reportId) || [];
    const newSettings = { 
      ...settings, 
      seoHistory: newHistory,
      // If deleting the current active analysis, set to most recent or empty
      seoAnalysis: settings.seoHistory?.find(r => r.id === reportId)?.analysis === settings.seoAnalysis 
        ? (newHistory[0]?.analysis || '') 
        : settings.seoAnalysis
    };
    setSettings(newSettings);
    await setDoc(doc(db, 'configuracoes', 'geral'), newSettings);
    toast.success('Report deleted.');
  };

  const handlePriceChange = (value: string) => {
    const digits = value.replace(/\D/g, '');
    if (!digits) {
      setPriceInput('0.00');
      setNewProduct(prev => ({ ...prev, price: 0 }));
      return;
    }
    const numericValue = parseInt(digits) / 100;
    const formatted = numericValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    setPriceInput(formatted);
    setNewProduct(prev => ({ ...prev, price: numericValue }));
  };

  const handleOldPriceChange = (value: string) => {
    const digits = value.replace(/\D/g, '');
    if (!digits) {
      setOldPriceInput('0.00');
      setNewProduct(prev => ({ ...prev, oldPrice: 0 }));
      return;
    }
    const numericValue = parseInt(digits) / 100;
    const formatted = numericValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    setOldPriceInput(formatted);
    setNewProduct(prev => ({ ...prev, oldPrice: numericValue }));
  };

  const resetProductForm = () => {
    setNewProduct({ 
      title: '', description: '', price: 0, image: '', categoryId: '', isMeal: false,
      ingredients: '', allowedSides: [], isActive: true, oldPrice: 0, duration: 0, gender: 'feminino',
      preInstruction: '', postInstruction: '', anamneseFormId: '',
      maintenanceDays: 0,
      variations: [], priceType: 'fixed'
    });
    setPriceInput('');
    setOldPriceInput('');
    setDurationHours('');
    setDurationMinutes('');
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!newProduct.title || !newProduct.categoryId) {
        toast.error('Please fill in the title and category.');
        return;
      }

      const totalDuration = ((parseInt(durationHours) || 0) * 60) + (parseInt(durationMinutes) || 0);

      const productData = { 
        ...newProduct, 
        department: currentDepartment || newProduct.department 
      };

      if (isEditingProduct) {
        await updateDoc(doc(db, 'produtos', isEditingProduct.id), {
          ...productData,
          duration: totalDuration
        });
        setIsEditingProduct(null);
        toast.success('Service updated successfully!');
      } else {
        await addDoc(collection(db, 'produtos'), { 
          ...productData, 
          isActive: true,
          duration: totalDuration 
        });
        toast.success('Service added successfully!');
      }
      resetProductForm();
    } catch (err) {
      toast.error('Error saving service.');
    }
  };

  const toggleProductStatus = async (product: Product) => {
    try {
      await updateDoc(doc(db, 'produtos', product.id), { isActive: product.isActive === false ? true : false });
    } catch (err) {
      alert('Error changing product status.');
    }
  };

  const moveCategory = async (id: string, direction: 'up' | 'down') => {
    const index = categories.findIndex(c => c.id === id);
    if (index === -1) return;
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === categories.length - 1) return;
    const otherIndex = direction === 'up' ? index - 1 : index + 1;
    const current = categories[index];
    const other = categories[otherIndex];
    const currentOrder = current.order ?? index;
    const otherOrder = other.order ?? otherIndex;
    let newCurrentOrder = otherOrder;
    let newOtherOrder = currentOrder;
    if (newCurrentOrder === newOtherOrder) {
      newCurrentOrder = direction === 'up' ? newOtherOrder - 1 : newOtherOrder + 1;
    }
    await updateDoc(doc(db, 'categorias', current.id), { order: newCurrentOrder });
    await updateDoc(doc(db, 'categorias', other.id), { order: newOtherOrder });
  };

  const handleAddSide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSide.name) return;
    try {
      if (isEditingSide) {
        await updateDoc(doc(db, 'acompanhamentos', isEditingSide.id), newSide);
        toast.success('Acompanhamento atualizado!');
      } else {
        await addDoc(collection(db, 'acompanhamentos'), newSide);
        toast.success('Acompanhamento adicionado!');
      }
      setNewSide({ name: '', price: 0 });
      setSidePriceInput('');
      setIsEditingSide(null);
    } catch (error) {
      toast.error('Error saving tracking info');
    }
  };

  const deleteSide = (id: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'Excluir Acompanhamento',
      message: 'Tem certeza que deseja excluir este acompanhamento?',
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'acompanhamentos', id));
          toast.success('Acompanhamento excluído!');
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } catch (error) {
          toast.error('Error deleting');
        }
      }
    });
  };

  const handleSidePriceChange = (val: string) => {
    setSidePriceInput(val);
    const numeric = parseFloat(val.replace(',', '.'));
    if (!isNaN(numeric)) setNewSide({ ...newSide, price: numeric });
  };

  const handleAddCategory = async (e: React.FormEvent, dept?: 'hair' | 'makeup' | 'nails' | 'spa' | 'clinic' | 'aesthetic') => {
    e.preventDefault();
    try {
      if (!newCategory.title) {
        toast.error('Please fill in the category title.');
        return;
      }
      if (isEditingCategory) {
        await updateDoc(doc(db, 'categorias', isEditingCategory.id), { 
          title: newCategory.title,
          department: newCategory.department || dept
        });
        setIsEditingCategory(null);
        toast.success('Category updated successfully!');
      } else {
        const maxOrder = categories.reduce((max, c) => Math.max(max, c.order || 0), 0);
        await addDoc(collection(db, 'categorias'), { 
          title: newCategory.title, 
          order: maxOrder + 1,
          department: dept || newCategory.department
        });
        toast.success('Category added successfully!');
      }
      setNewCategory({ title: '', order: 0 });
    } catch (err: any) {
      toast.error('Error saving category.');
    }
  };

  const seedTestData = async () => {
    setIsSeeding(true);
    try {
      const catRefs: { [key: string]: string } = {};
      const demoCats = [
        { title: 'Estética Facial', dept: 'aesthetic' },
        { title: 'Cabelo & Cor', dept: 'hair' },
        { title: 'Manicure & Pedicure', dept: 'nails' },
        { title: 'Maquiagem Profissional', dept: 'makeup' },
        { title: 'Massagem & Relaxamento', dept: 'spa' },
        { title: 'Clínica Especializada', dept: 'clinic' },
        { title: 'Estética Corporal', dept: 'aesthetic' }
      ];

      for (const cat of demoCats) {
        const docRef = await addDoc(collection(db, 'categorias'), { 
          title: cat.title, 
          department: cat.dept, 
          order: 0 
        });
        catRefs[cat.title] = docRef.id;
      }

      const anamneseRef = await addDoc(collection(db, 'anamnese_forms'), {
        title: 'Ficha de Avaliação Estética',
        questions: [
          { id: '1', label: 'Possui alguma alergia?', type: 'text', required: true },
          { id: '2', label: 'Está gestante?', type: 'choice', options: ['Sim', 'Não'], required: true },
          { id: '3', label: 'Usa algum ácido na pele?', type: 'text', required: false }
        ]
      });

      const demoProducts = [
        // Aesthetic
        { title: 'Limpeza de Pele Profunda', category: 'Estética Facial', price: 150, duration: 60, dept: 'aesthetic', maintenance: 30 },
        { title: 'Botox (3 áreas)', category: 'Estética Facial', price: 950, duration: 30, dept: 'aesthetic', maintenance: 120 },
        { title: 'Design de Sobrancelha', category: 'Estética Facial', price: 45, duration: 20, dept: 'aesthetic', maintenance: 20 },
        
        // Hair
        { title: 'Corte Feminino', category: 'Cabelo & Cor', price: 120, duration: 60, dept: 'hair', maintenance: 60 },
        { title: 'Escova & Lavagem', category: 'Cabelo & Cor', price: 65, duration: 40, dept: 'hair', maintenance: 7 },
        { title: 'Mechas / Luzes', category: 'Cabelo & Cor', price: 450, duration: 240, dept: 'hair', maintenance: 90 },
        
        // Nails
        { title: 'Pé e Mão', category: 'Manicure & Pedicure', price: 55, duration: 90, dept: 'nails', maintenance: 15 },
        { title: 'Alongamento em Fibra', category: 'Manicure & Pedicure', price: 180, duration: 150, dept: 'nails', maintenance: 21 },
        { title: 'Blindagem de Diamante', category: 'Manicure & Pedicure', price: 110, duration: 60, dept: 'nails', maintenance: 20 },
        
        // Makeup
        { title: 'Maquiagem Social', category: 'Maquiagem Profissional', price: 250, duration: 90, dept: 'makeup', maintenance: 1 },
        { title: 'Maquiagem para Noivas', category: 'Maquiagem Profissional', price: 850, duration: 180, dept: 'makeup', maintenance: 1 },
        { title: 'Cílios Postiços (Aplicação)', category: 'Maquiagem Profissional', price: 45, duration: 15, dept: 'makeup', maintenance: 1 },
        
        // Spa
        { title: 'Massagem Relaxante', category: 'Massagem & Relaxamento', price: 140, duration: 60, dept: 'spa', maintenance: 15 },
        { title: 'Drenagem Linfática', category: 'Massagem & Relaxamento', price: 160, duration: 60, dept: 'spa', maintenance: 7 },
        { title: 'Day Spa (Pacote)', category: 'Massagem & Relaxamento', price: 450, duration: 180, dept: 'spa', maintenance: 30 },
        
        // Clinic
        { title: 'Harmonização Facial', category: 'Clínica Especializada', price: 1200, duration: 90, dept: 'clinic', maintenance: 180 },
        { title: 'Preenchimento Labial', category: 'Clínica Especializada', price: 850, duration: 45, dept: 'clinic', maintenance: 180 },
        
        // Extra Aesthetic
        { title: 'Criolipólise', category: 'Estética Corporal', price: 350, duration: 60, dept: 'aesthetic', maintenance: 30 },
        { title: 'Depilação a Lazer', category: 'Estética Corporal', price: 120, duration: 30, dept: 'aesthetic', maintenance: 30 }
      ];

      for (const prod of demoProducts) {
        await addDoc(collection(db, 'produtos'), {
          title: prod.title,
          description: 'Procedimento realizado com excelência pela equipe Cris Gasparre.',
          price: prod.price,
          duration: prod.duration,
          categoryId: catRefs[prod.category],
          department: prod.dept,
          isActive: true,
          maintenanceDays: prod.maintenance,
          anamneseFormId: prod.title === 'Limpeza de Pele Profunda' ? anamneseRef.id : '',
          variations: [],
          priceType: 'fixed'
        });
      }

      const now = new Date();
      
      // Seed Professionals if missing
      const profsSnap = await getDocs(collection(db, 'profissionais'));
      let activeProfs = profsSnap.docs.map(d => ({ id: d.id, ...d.data() } as any));
      
      if (activeProfs.length === 0) {
        const demoProfs = [
          { name: 'Sara Costa', departments: ['aesthetic', 'clinic'], order: 1, isActive: true },
          { name: 'Giovana Silva', departments: ['aesthetic', 'hair'], order: 2, isActive: true },
          { name: 'Sabrina Fernandes', departments: ['nails', 'makeup'], order: 3, isActive: true },
          { name: 'Raíssa Lima', departments: ['spa', 'aesthetic'], order: 4, isActive: true },
          { name: 'Julia Santos', departments: ['nails', 'spa'], order: 5, isActive: true }
        ];
        for (const p of demoProfs) {
          const docRef = await addDoc(collection(db, 'profissionais'), p);
          activeProfs.push({ id: docRef.id, ...p });
        }
      }

      const demoOrders = [
        { name: 'Maria Oliveira', phone: '11999999999', procedure: 'Limpeza de Pele Profunda', daysAgo: 26, email: 'maria@test.com', status: 'completed' },
        { name: 'Julia Santos', phone: '11888888888', procedure: 'Pé e Mão', daysAgo: 14, email: 'julia@test.com', status: 'completed' },
        { name: 'Beatriz Costa', phone: '11777777777', procedure: 'Design de Sobrancelha', daysAgo: 18, email: 'beatriz@test.com', status: 'completed' }
      ];

      // Generate many orders for the current week to show in calendar
      const currentWeekOrders = [];
      const days = [-2, -1, 0, 1, 2, 3, 4]; // Around today
      const hours = ['09:00', '10:00', '11:30', '14:00', '15:30', '17:00'];
      const names = ['Ana Silva', 'Carla Mendes', 'Dandara Paz', 'Elena Rocha', 'Fernanda Lima', 'Gisele B', 'Helena M', 'Iara S'];

      for (let i = 0; i < 35; i++) {
        const dayOffset = days[Math.floor(Math.random() * days.length)];
        const hour = hours[Math.floor(Math.random() * hours.length)];
        const name = names[Math.floor(Math.random() * names.length)];
        const prod = demoProducts[Math.floor(Math.random() * demoProducts.length)];
        const prof = activeProfs[Math.floor(Math.random() * activeProfs.length)];

        const date = new Date(now);
        date.setDate(now.getDate() + dayOffset);
        
        currentWeekOrders.push({
          customerName: name,
          phone: '(11) 9' + Math.floor(10000000 + Math.random() * 90000000).toString().slice(0, 8),
          email: name.toLowerCase().replace(' ', '.') + '@test.com',
          status: dayOffset < 0 ? 'completed' : 'pending',
          items: [{
            title: prod.title,
            quantity: 1,
            price: prod.price,
            productId: 'demo',
            professionalId: prof.id,
            professionalName: prof.name,
            department: prod.dept,
            duration: prod.duration || 60,
            appointmentTime: hour
          }],
          total: prod.price,
          appointmentDate: date.toLocaleDateString('pt-BR'),
          appointmentTime: hour,
          pickupDate: date.toLocaleDateString('pt-BR'),
          pickupTime: hour,
          createdAt: new Date(),
          orderLanguage: 'pt'
        });
      }

      for (const o of demoOrders) {
        const orderDate = new Date(now);
        orderDate.setDate(now.getDate() - o.daysAgo);
        
        await addDoc(collection(db, 'pedidos'), {
          customerName: o.name,
          phone: o.phone,
          email: o.email,
          status: o.status,
          items: [{ 
            title: o.procedure, 
            quantity: 1, 
            price: demoProducts.find(p => p.title === o.procedure)?.price || 0,
            professionalName: activeProfs[0].name,
            professionalId: activeProfs[0].id
          }],
          total: demoProducts.find(p => p.title === o.procedure)?.price || 0,
          pickupDate: orderDate.toLocaleDateString('pt-BR'),
          pickupTime: '14:00',
          appointmentDate: orderDate.toLocaleDateString('pt-BR'),
          appointmentTime: '14:00',
          createdAt: orderDate,
          orderLanguage: 'pt'
        });
      }

      for (const o of currentWeekOrders) {
        await addDoc(collection(db, 'pedidos'), o);
      }

      toast.success('Dados de teste gerados com sucesso!');
    } catch (err) {
      console.error(err);
      toast.error('Erro ao gerar dados. Verifique as regras do Firebase.');
    } finally {
      setIsSeeding(false);
    }
  };

  const deleteProduct = async (id: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'Excluir Produto',
      message: 'Deseja realmente excluir este produto?',
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'produtos', id));
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } catch (err) {
          alert('Error deleting product.');
        }
      }
    });
  };

  const deleteCategory = async (id: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'Excluir Categoria',
      message: 'Deseja realmente excluir esta categoria?',
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'categorias', id));
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } catch (err) {
          alert('Error deleting category.');
        }
      }
    });
  };

  const deleteOrder = async (id: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'Delete Order',
      message: 'Do you really want to delete this order?',
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'pedidos', id));
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } catch (err) {
          alert('Error deleting order.');
        }
      }
    });
  };

  const deleteCustomer = async (customer: any) => {
    const customerId = customer.phone || customer.email || customer.name;
    const customerOrders = orders.filter(o => (o.phone || o.email || o.customerName) === customerId);
    try {
      setIsSaving(true);
      for (const order of customerOrders) await deleteDoc(doc(db, 'pedidos', order.id));
      toast.success('Customer and their orders deleted successfully!');
    } catch (error) {
      toast.error('Error deleting customer');
    } finally {
      setIsSaving(false);
      setConfirmModal(prev => ({ ...prev, isOpen: false }));
    }
  };

  const updateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const originalId = isEditingCustomer.phone || isEditingCustomer.email || isEditingCustomer.name;
    const customerOrders = orders.filter(o => (o.phone || o.email || o.customerName) === originalId);
    try {
      setIsSaving(true);
      
      // Update orders
      for (const order of customerOrders) {
        await updateDoc(doc(db, 'pedidos', order.id), {
          customerName: editCustomerForm.name, phone: editCustomerForm.phone, email: editCustomerForm.email,
          birthday: editCustomerForm.birthday, address: editCustomerForm.address
        });
      }

      // Update/Create notes/history record
      const record = customerRecords.find(r => r.phone === originalId);
      if (record) {
        await updateDoc(doc(db, 'clientes_historico', record.id), {
          name: editCustomerForm.name,
          phone: editCustomerForm.phone,
          email: editCustomerForm.email || '',
          notes: editCustomerForm.notes || ''
        });
      } else {
        await addDoc(collection(db, 'clientes_historico'), {
          name: editCustomerForm.name,
          phone: editCustomerForm.phone,
          email: editCustomerForm.email || '',
          notes: editCustomerForm.notes || '',
          formulas: []
        });
      }

      toast.success('Informações da cliente atualizadas!');
      setIsEditingCustomer(null);
    } catch (error) {
      toast.error('Erro ao atualizar cliente');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditingOrder) return;
    try {
      await updateDoc(doc(db, 'pedidos', isEditingOrder.id), editOrderForm);
      setIsEditingOrder(null);
    } catch (err) {
      alert('Error updating order.');
    }
  };

  const toggleOrder = (orderId: string) => {
    setExpandedOrders(prev => prev.includes(orderId) ? prev.filter(id => id !== orderId) : [...prev, orderId]);
  };

  const copyLink = () => {
    const url = `${window.location.origin}/?slug=${settings?.slug || 'easy-menu'}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const printOrder = (order: Order) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    const dateStr = order.createdAt?.toDate ? order.createdAt.toDate().toLocaleString('pt-BR') : 'N/A';
    let itemsHtml = order.items.map(item => `
      <div style="display: flex; justify-content: space-between; border-bottom: 1px dashed #ccc; padding: 4px 0;">
        <span>${item.quantity}x ${item.title}</span>
        <span>${currencySymbol} ${(item.price * item.quantity).toFixed(2).replace('.', ',')}</span>
      </div>
      ${item.mealOptions ? `
        <div style="font-size: 10px; color: #666; margin-left: 10px; margin-bottom: 4px;">
          ${item.mealOptions.removals.length > 0 ? `<div>Remover: ${item.mealOptions.removals.join(', ')}</div>` : ''}
          ${item.mealOptions.sides.length > 0 ? `<div>Acompanhamentos: ${item.mealOptions.sides.map(s => s.name).join(', ')}</div>` : ''}
        </div>
      ` : ''}
    `).join('');
    printWindow.document.write(`
      <html>
        <head>
          <title>Comanda - ${order.customerName}</title>
          <style>
            body { font-family: 'Courier New', Courier, monospace; width: 80mm; padding: 5mm; margin: 0; }
            .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 10px; }
            .section { margin-bottom: 10px; }
            .label { font-weight: bold; font-size: 12px; }
            .value { font-size: 12px; }
            .total { text-align: right; font-weight: bold; font-size: 16px; border-top: 2px solid #000; padding-top: 10px; margin-top: 10px; }
          </style>
        </head>
        <body>
          <div class="header"><h2>${settings.brandName}</h2><p>${dateStr}</p></div>
          <div class="section"><div class="label">CUSTOMER:</div><div class="value">${order.customerName}</div></div>
          <div class="section"><div class="label">TELEFONE:</div><div class="value">${order.phone}</div></div>
          <div class="section"><div class="label">ENDEREÇO:</div><div class="value">${order.address}</div></div>
          <div class="section"><div class="label">ITENS:</div><div>${itemsHtml}</div></div>
          <div class="total">TOTAL: ${currencySymbol} ${order.total.toFixed(2).replace('.', ',')}</div>
          <script>window.onload = () => { window.print(); window.onafterprint = () => window.close(); };</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const isBirthdayThisWeek = (birthdayStr: string, orderLanguage?: string) => {
    if (!birthdayStr) return false;
    const parts = birthdayStr.split('/');
    if (parts.length < 2) return false;
    const lang = orderLanguage || settings.language;
    let day, month;
    if (lang === 'en') {
      month = parseInt(parts[0]) - 1; day = parseInt(parts[1]);
      if (month > 11) { day = parseInt(parts[0]); month = parseInt(parts[1]) - 1; }
    } else {
      day = parseInt(parts[0]); month = parseInt(parts[1]) - 1;
      if (month > 11) { month = parseInt(parts[0]) - 1; day = parseInt(parts[1]); }
    }
    if (isNaN(day) || isNaN(month) || month < 0 || month > 11) return false;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const bdayThisYear = new Date(today.getFullYear(), month, day);
    const diffDays = Math.ceil((bdayThisYear.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays >= 0 && diffDays <= 7) return true;
    const bdayNextYear = new Date(today.getFullYear() + 1, month, day);
    const diffDaysNext = Math.ceil((bdayNextYear.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return diffDaysNext >= 0 && diffDaysNext <= 7;
  };

  const parseDateString = (str: string, lang: string) => {
    if (!str) return null;
    const separator = str.includes('/') ? '/' : (str.includes('-') ? '-' : null);
    if (!separator) return null;
    
    const parts = str.split(separator);
    if (parts.length !== 3) return null;
    
    let d: number, m: number, y: number;
    
    // Check if it's YYYY-MM-DD (standard HTML date input format)
    if (parts[0].length === 4) {
      y = parseInt(parts[0]);
      m = parseInt(parts[1]);
      d = parseInt(parts[2].split(' ')[0]); // Handle cases with time
    } 
    // Handle DD/MM/YYYY or MM/DD/YYYY
    else if (lang === 'en') {
      m = parseInt(parts[0]);
      d = parseInt(parts[1]);
      y = parseInt(parts[2].split(' ')[0]);
    } else {
      d = parseInt(parts[0]);
      m = parseInt(parts[1]);
      y = parseInt(parts[2].split(' ')[0]);
    }
    
    if (isNaN(d) || isNaN(m) || isNaN(y) || m > 12 || d > 31) return null;
    
    const date = new Date(y, m - 1, d);
    date.setHours(0, 0, 0, 0);
    return date;
  };

  const filteredOrders = orders.filter(order => {
    const matchesSearch = order.customerName.toLowerCase().includes(orderSearch.toLowerCase());
    const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
    let matchesDate = true;
    if (startDate || endDate) {
      let orderDate = order.pickupDate ? parseDateString(order.pickupDate, order.orderLanguage || settings.language || 'pt') : null;
      if (!orderDate && order.createdAt?.toDate) { orderDate = order.createdAt.toDate(); orderDate.setHours(0, 0, 0, 0); }
      if (orderDate) {
        if (startDate) { const start = parseDateString(startDate, settings.language || 'pt'); if (start && orderDate < start) matchesDate = false; }
        if (endDate) { const end = parseDateString(endDate, settings.language || 'pt'); if (end && orderDate > end) matchesDate = false; }
      } else matchesDate = false;
    }
    const matchesDept = orderDeptFilter === 'all' || order.items?.some(i => i.department === orderDeptFilter);
    const matchesPro = orderProfessionalFilter === 'all' || order.items?.some(i => i.professionalId === orderProfessionalFilter);
    return matchesSearch && matchesDate && matchesStatus && matchesDept && matchesPro;
  });

  const reminderOrders = useMemo(() => {
    if (!reminderMode) return [];
    
    // Determine the active department
    const activeDept = 
      deptLoggedIn.hair ? 'hair' : 
      deptLoggedIn.makeup ? 'makeup' : 
      deptLoggedIn.nails ? 'nails' : 
      deptLoggedIn.spa ? 'spa' :
      deptLoggedIn.clinic ? 'clinic' :
      deptLoggedIn.aesthetic ? 'aesthetic' : 
      null;
    
    const targetDate = new Date();
    if (reminderMode === '48h') targetDate.setDate(targetDate.getDate() + 2);
    targetDate.setHours(0, 0, 0, 0);

    return orders.filter(order => {
      // Filter by department if one is active
      const matchesDept = !activeDept || order.items?.some(i => i.department === activeDept);
      if (!matchesDept) return false;

      const orderDate = order.appointmentDate ? parseDateString(order.appointmentDate, order.orderLanguage || settings.language || 'pt') : null;
      return orderDate && orderDate.getTime() === targetDate.getTime();
    }).sort((a, b) => {
      const timeA = a.appointmentTime || '00:00';
      const timeB = b.appointmentTime || '00:00';
      return timeA.localeCompare(timeB);
    });
  }, [orders, reminderMode, settings.language, deptLoggedIn]);

  const getReminderMessage = (order: Order, type: 'today' | '48h') => {
    const brand = settings.brandName || 'Easy Beauty';
    const services = order.items.map(i => `${i.title}${i.professionalName ? ` (${i.professionalName})` : ''}`).join(', ');
    const dateArr = order.items.map(i => i.appointmentDate || order.appointmentDate).filter(Boolean);
    const date = dateArr.length > 0 ? dateArr[0] : (order.appointmentDate || order.pickupDate || '');
    const timeArr = order.items.map(i => i.appointmentTime || order.appointmentTime).filter(Boolean);
    const uniqueTimes = Array.from(new Set(timeArr));
    const time = uniqueTimes.length > 0 ? uniqueTimes.join(' / ') : (order.appointmentTime || '');
    
    let template = '';
    if (type === 'today') {
      template = settings.reminderTemplateToday || `Olá {nome}! �� Passando da {marca} para confirmar seu horário de hoje:

�� Agendamento:
{detalhes}

Já estamos te esperando! Até já. ✨`;
    } else {
      template = settings.reminderTemplate48h || `Olá {nome}! �� Tudo bem? 

Passando da {marca} para lembrar do seu agendamento daqui a 2 dias (dia {data}):

�� Agendamento:
{detalhes}

Podemos confirmar sua vinda? ✨`;
    }

    const details = `Serviços: ${services}\nHorário: ${time}`;

    return template
      .replace(/{nome}/g, order.customerName)
      .replace(/{marca}/g, brand)
      .replace(/{data}/g, date)
      .replace(/{detalhes}/g, details);
  };

  const batchSummary = useMemo(() => {
    const summary: { [key: string]: number } = {};
    const sidesSummary: { [key: string]: number } = {};
    filteredOrders.forEach(order => {
      order.items.forEach(item => {
        summary[item.title] = (summary[item.title] || 0) + item.quantity;
        if (item.mealOptions?.sides) item.mealOptions.sides.forEach(side => sidesSummary[side.name] = (sidesSummary[side.name] || 0) + item.quantity);
      });
    });
    return { items: summary, sides: sidesSummary };
  }, [filteredOrders]);

  const currencySymbol = settings?.currency === 'USD' ? '$' : 'R$';

  if (!isLoggedIn) {
    return (
      <div className="flex-grow flex items-center justify-center p-4">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="glass p-8 rounded-3xl w-full max-w-md shadow-2xl">
          <div className="flex flex-col items-center mb-8">
            <div className="h-32 w-32 flex items-center justify-center mb-4 rounded-full overflow-hidden border-2 border-white shadow-md bg-white">
              <img src={settings?.logo || DEFAULT_LOGO} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            </div>
            <h1 className="text-2xl font-serif font-bold opacity-90">Admin Panel - Easy Beauty</h1>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <input type="password" placeholder="Access Password" className="w-full p-4 rounded-xl border border-gray-300 focus:ring-2 outline-none" value={password} onChange={e => setPassword(e.target.value)} />
            <button type="submit" className="w-full py-4 rounded-xl font-bold text-lg shadow-lg" style={{ backgroundColor: settings?.primaryColor || '#865d39', color: getContrastColor(settings?.primaryColor || '#865d39') }}>Login</button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex-grow flex flex-col md:flex-row w-full overflow-x-hidden">
      <div className="w-full md:w-64 glass border-r border-white/20 p-4 md:p-6 flex flex-col gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="h-16 w-16 flex items-center justify-center rounded-full overflow-hidden border border-white/50 bg-white shadow-sm">
            <img src={settings?.logo || DEFAULT_LOGO} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          </div>
          <span className="font-serif font-bold text-lg opacity-90">{settings?.brandName || 'Easy Waxing'}</span>
        </div>
        <nav className="flex flex-col gap-2">
            {[
      { id: 'orders', label: 'Agenda Unificada', icon: Calendar },
      { id: 'financeiro', label: 'Financeiro', icon: DollarSign },
      { id: 'professionals', label: 'Profissionais', icon: Users },
      { id: 'working-hours', label: 'Horário de Atendimento', icon: Clock },
      { id: 'categories', label: 'Categorias', icon: Layers },
      { id: 'catalog', label: 'Serviços e Catálogo', icon: Package },
      { id: 'sides', label: 'Retornos', icon: History },
      { id: 'anamnese', label: 'Fichas de Anamnese', icon: ClipboardList },
      { id: 'customers', label: 'CLIENTES', icon: Users },
      { id: 'blacklist', label: 'Blacklist', icon: Lock },
      { id: 'holidays', icon: CalendarOff, label: 'Folgas e Feriados' },
      { id: 'seo', icon: SparklesAI, label: 'SEO AI Assistant' },
      { id: 'settings', icon: SettingsIcon, label: 'Configurações do App' }
            ].map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id as any)} className={cn("flex items-center gap-3 p-3 rounded-xl transition-all", activeTab === tab.id ? "shadow-lg" : "hover:bg-white/30")} style={activeTab === tab.id ? { backgroundColor: settings?.primaryColor || '#865d39', color: getContrastColor(settings?.primaryColor || '#865d39') } : {}}>
                <tab.icon size={20} className="shrink-0" />
                <span className="truncate text-xs font-bold uppercase">{tab.label}</span>
              </button>
            ))}
        </nav>
        <button onClick={() => { setIsLoggedIn(false); setIsAdmin(false); window.history.pushState({}, '', '/'); }} className="mt-auto flex items-center gap-3 p-3 rounded-xl hover:bg-red-50 text-red-600 transition-all font-bold">
          <LogOut size={20} /> Logout
        </button>
      </div>

      <main className="flex-grow p-4 md:p-10 overflow-y-auto overflow-x-hidden min-w-0">
        {activeTab === 'financeiro' && (() => {
          const startLimit = parseDateString(financeStartDate, 'pt');
          const endLimit = parseDateString(financeEndDate, 'pt');

          const getOrderDate = (order: Order) => {
            let d = order.appointmentDate ? parseDateString(order.appointmentDate, order.orderLanguage || settings.language || 'pt') : null;
            if (!d && order.pickupDate) {
              d = parseDateString(order.pickupDate, order.orderLanguage || settings.language || 'pt');
            }
            if (!d && order.createdAt?.toDate) {
              d = order.createdAt.toDate();
            }
            if (!d && order.createdAt) {
              try {
                d = new Date(order.createdAt.seconds ? order.createdAt.seconds * 1000 : order.createdAt);
              } catch (e) {}
            }
            if (d) {
              const copy = new Date(d);
              copy.setHours(0,0,0,0);
              return copy;
            }
            return null;
          };

          const matchedOrders = orders.filter(order => {
            const ordDate = getOrderDate(order);
            if (ordDate) {
              if (startLimit && ordDate < startLimit) return false;
              if (endLimit && ordDate > endLimit) return false;
            } else {
              return false;
            }

            if (financeProfFilter !== 'all') {
              const matchesProf = order.professionalId === financeProfFilter || 
                order.items.some(it => it.professionalId === financeProfFilter);
              if (!matchesProf) return false;
            }

            if (financeStatusFilter === 'completed') {
              if (order.status !== 'completed') return false;
            } else if (financeStatusFilter === 'pending_confirmed') {
              if (order.status !== 'pending' && order.status !== 'confirmed') return false;
            } else {
              if (order.status === 'cancelled') return false;
            }

            return true;
          });

          const totalRevenue = matchedOrders.reduce((sum, o) => sum + (o.total || 0), 0);
          const totalDiscounts = matchedOrders.reduce((sum, o) => sum + (o.discount || 0) + (o.giftCard || 0) + (o.voucher || 0), 0);
          const totalTips = matchedOrders.reduce((sum, o) => sum + (o.tip || 0), 0);
          const netRevenue = totalRevenue + totalTips - totalDiscounts;
          const totalCount = matchedOrders.length;
          const averageTicket = totalCount > 0 ? (totalRevenue / totalCount) : 0;

          const paymentMethods: Record<string, number> = {};
          matchedOrders.forEach(o => {
            const pm = o.paymentMethod || 'Não Definido';
            paymentMethods[pm] = (paymentMethods[pm] || 0) + o.total;
          });

          const serviceStats: Record<string, { qty: number; revenue: number }> = {};
          matchedOrders.forEach(o => {
            o.items.forEach(it => {
              const title = it.title || 'Serviço s/ Nome';
              if (!serviceStats[title]) {
                serviceStats[title] = { qty: 0, revenue: 0 };
              }
              serviceStats[title].qty += (it.quantity || 1);
              serviceStats[title].revenue += (it.price || 0) * (it.quantity || 1);
            });
          });
          const topServices = Object.entries(serviceStats)
            .map(([title, val]) => ({ title, ...val }))
            .sort((a, b) => b.revenue - a.revenue);

          const professionalStats: Record<string, { qty: number; revenue: number }> = {};
          matchedOrders.forEach(o => {
            o.items.forEach(it => {
              const profName = it.professionalName || o.professionalName || 'Não Definido';
              if (!professionalStats[profName]) {
                professionalStats[profName] = { qty: 0, revenue: 0 };
              }
              professionalStats[profName].qty += 1;
              professionalStats[profName].revenue += (it.price || 0) * (it.quantity || 1);
            });
          });
          const topProfessionals = Object.entries(professionalStats)
            .map(([name, val]) => ({ name, ...val }))
            .sort((a, b) => b.revenue - a.revenue);

          return (
            <div className="space-y-8 pb-32 font-sans text-black">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h2 className="text-3xl font-serif font-bold">Relatório Financeiro</h2>
                  <p className="text-sm opacity-60">Monitore o faturamento, ticket médio, meios de pagamento e produtividade da equipe.</p>
                </div>
              </div>

              <div className="glass p-6 rounded-3xl border border-white/20 shadow-md space-y-4">
                <h3 className="text-xs font-bold uppercase opacity-60 flex items-center gap-2">
                  <span>Filtros do Relatório</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-black uppercase opacity-50 block ml-1">De (Data Inicial)</label>
                    <input 
                      type="date" 
                      className="w-full p-3 rounded-xl border border-black/10 bg-white/50 focus:bg-white outline-none focus:ring-1 focus:ring-black"
                      value={financeStartDate}
                      onChange={e => setFinanceStartDate(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-black uppercase opacity-50 block ml-1">Até (Data Final)</label>
                    <input 
                      type="date" 
                      className="w-full p-3 rounded-xl border border-black/10 bg-white/50 focus:bg-white outline-none focus:ring-1 focus:ring-black"
                      value={financeEndDate}
                      onChange={e => setFinanceEndDate(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-black uppercase opacity-50 block ml-1">Profissional</label>
                    <select 
                      className="w-full p-3 rounded-xl border border-black/10 bg-white/50 focus:bg-white outline-none focus:ring-1 focus:ring-black"
                      value={financeProfFilter}
                      onChange={e => setFinanceProfFilter(e.target.value)}
                    >
                      <option value="all">Todas as Profissionais</option>
                      {professionals.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-black uppercase opacity-50 block ml-1">Status Atendimento</label>
                    <select 
                      className="w-full p-3 rounded-xl border border-black/10 bg-white/50 focus:bg-white outline-none focus:ring-1 focus:ring-black"
                      value={financeStatusFilter}
                      onChange={e => setFinanceStatusFilter(e.target.value as any)}
                    >
                      <option value="completed">Apenas Finalizados</option>
                      <option value="pending_confirmed">Pendentes / Confirmados</option>
                      <option value="all">Geral (Exceto Cancelados)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="glass p-6 rounded-3xl border border-red-100 flex flex-col justify-between shadow-md relative overflow-hidden bg-gradient-to-tr from-stone-50 to-white">
                  <div className="space-y-2">
                    <span className="text-[10px] font-black uppercase opacity-50 block">Valor Líquido Recebido</span>
                    <h4 className="text-3xl font-bold font-serif" style={{ color: settings.primaryColor }}>
                      {currencySymbol} {netRevenue.toFixed(2)}
                    </h4>
                  </div>
                  <div className="mt-4 text-[10px] opacity-40">
                    Soma de preços + gorjetas, deduzidos os descontos
                  </div>
                </div>

                <div className="glass p-6 rounded-3xl border border-white/20 flex flex-col justify-between shadow-md bg-white/30">
                  <div className="space-y-2">
                    <span className="text-[10px] font-black uppercase opacity-50 block">Faturamento Bruto</span>
                    <h4 className="text-2xl font-bold font-mono">
                      {currencySymbol} {totalRevenue.toFixed(2)}
                    </h4>
                  </div>
                  <div className="mt-4 text-[10px] opacity-40 flex justify-between">
                    <span>Gorjetas: +{currencySymbol}{totalTips.toFixed(2)}</span>
                    <span>Desc: -{currencySymbol}{totalDiscounts.toFixed(2)}</span>
                  </div>
                </div>

                <div className="glass p-6 rounded-3xl border border-white/20 flex flex-col justify-between shadow-md bg-white/30">
                  <div className="space-y-2">
                    <span className="text-[10px] font-black uppercase opacity-50 block">Atendimentos Realizados</span>
                    <h4 className="text-3xl font-bold font-mono">
                      {totalCount}
                    </h4>
                  </div>
                  <div className="mt-4 text-[10px] opacity-40">
                    No período selecionado
                  </div>
                </div>

                <div className="glass p-6 rounded-3xl border border-white/20 flex flex-col justify-between shadow-md bg-white/30">
                  <div className="space-y-2">
                    <span className="text-[10px] font-black uppercase opacity-50 block">Ticket Médio</span>
                    <h4 className="text-2xl font-bold font-mono">
                      {currencySymbol} {averageTicket.toFixed(2)}
                    </h4>
                  </div>
                  <div className="mt-4 text-[10px] opacity-40">
                    Valor médio gasto por atendimento
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="glass p-6 rounded-3xl border border-white/20 shadow-sm space-y-4">
                  <h3 className="text-sm font-bold opacity-80 uppercase border-b pb-2 flex items-center justify-between">
                    <span>Serviços Mais Procurados</span>
                    <span className="text-xs opacity-50 font-normal">Rank por Receita</span>
                  </h3>
                  <div className="space-y-3 max-h-[400px] overflow-y-auto">
                    {topServices.map((service, idx) => (
                      <div key={idx} className="flex justify-between items-center bg-white/40 p-3 rounded-xl border border-black/5 hover:bg-white transition-colors">
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-black h-6 w-6 rounded-full bg-slate-200/50 flex items-center justify-center shrink-0">{idx + 1}</span>
                          <div>
                            <span className="text-sm font-bold block leading-tight">{service.title}</span>
                            <span className="text-[10px] opacity-50 uppercase font-black">{service.qty === 1 ? '1 vez realizado' : `${service.qty} vezes realizado`}</span>
                          </div>
                        </div>
                        <span className="text-sm font-mono font-bold">{currencySymbol} {service.revenue.toFixed(2)}</span>
                      </div>
                    ))}
                    {topServices.length === 0 && (
                      <p className="py-12 text-center text-xs opacity-40 italic">Nenhum serviço registrado neste período.</p>
                    )}
                  </div>
                </div>

                <div className="space-y-8">
                  <div className="glass p-6 rounded-3xl border border-white/20 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold opacity-80 uppercase border-b pb-2">Distribuição de Forma de Pagamento</h3>
                    <div className="space-y-3">
                      {Object.entries(paymentMethods).map(([method, val], idx) => {
                        const perc = totalRevenue > 0 ? (val / totalRevenue) * 100 : 0;
                        return (
                          <div key={idx} className="space-y-1">
                            <div className="flex justify-between items-center text-xs">
                              <span className="font-bold uppercase opacity-80">{method}</span>
                              <div className="space-x-2">
                                <span className="font-mono">{currencySymbol} {val.toFixed(2)}</span>
                                <span className="opacity-50 font-mono">({perc.toFixed(0)}%)</span>
                              </div>
                            </div>
                            <div className="w-full bg-black/5 rounded-full h-2 overflow-hidden">
                              <div className="h-full rounded-full" style={{ backgroundColor: settings.primaryColor, width: `${perc}%` }}></div>
                            </div>
                          </div>
                        );
                      })}
                      {Object.keys(paymentMethods).length === 0 && (
                        <p className="py-8 text-center text-xs opacity-40 italic">Nenhum meio de pagamento registrado ainda.</p>
                      )}
                    </div>
                  </div>

                  <div className="glass p-6 rounded-3xl border border-white/20 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold opacity-80 uppercase border-b pb-2">Faturamento por Profissional</h3>
                    <div className="space-y-3">
                      {topProfessionals.map((prof, idx) => (
                        <div key={idx} className="flex justify-between items-center bg-white/20 p-2.5 rounded-xl text-xs">
                          <span className="font-bold opacity-80">{prof.name}</span>
                          <div className="space-x-3 text-right">
                            <span className="opacity-60">{prof.qty} {prof.qty === 1 ? 'atendimento' : 'atendimentos'}</span>
                            <span className="font-bold text-sm font-mono">{currencySymbol} {prof.revenue.toFixed(2)}</span>
                          </div>
                        </div>
                      ))}
                      {topProfessionals.length === 0 && (
                        <p className="py-8 text-center text-xs opacity-40 italic">Nenhum registro de atendimento.</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="glass p-6 rounded-3xl border border-white/20 shadow-sm space-y-4">
                <h3 className="text-sm font-bold opacity-80 uppercase border-b pb-2">Lançamentos / Atendimentos no Período ({matchedOrders.length})</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-black/5 opacity-50 uppercase font-black text-[10px]">
                        <th className="py-3 px-2">Cliente</th>
                        <th className="py-3 px-2">Data/Hora</th>
                        <th className="py-3 px-2">Serviços</th>
                        <th className="py-3 px-2">Especialista</th>
                        <th className="py-3 px-2">Forma Pgto</th>
                        <th className="py-3 px-2 text-right">Líquido</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matchedOrders.map((order, idx) => {
                        const itemsString = order.items.map(i => i.title).join(', ');
                        const orderProfName = order.items.map(i => i.professionalName).filter(Boolean).join(', ') || order.professionalName || 'Geral';
                        const orderNet = order.total + (order.tip || 0) - (order.discount || 0) - (order.giftCard || 0) - (order.voucher || 0);
                        return (
                          <tr key={order.id} className="border-b border-black/5 hover:bg-white/40 transition-colors">
                            <td className="py-3 px-2 font-bold">{order.customerName}</td>
                            <td className="py-3 px-2 opacity-75">{order.appointmentDate || order.pickupDate} {order.appointmentTime}</td>
                            <td className="py-3 px-2 opacity-75 truncate max-w-[150px]">{itemsString}</td>
                            <td className="py-3 px-2 opacity-75">{orderProfName}</td>
                            <td className="py-3 px-2 opacity-75 uppercase">{order.paymentMethod || '-'}</td>
                            <td className="py-3 px-2 text-right font-bold font-mono text-stone-700">{currencySymbol} {orderNet.toFixed(2)}</td>
                          </tr>
                        );
                      })}
                      {matchedOrders.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-12 text-center text-xs opacity-40 italic">Nenhum agendamento encontrado no critério de busca.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })()}

        {activeTab === 'professionals' && (
          <div className="space-y-8 pb-32">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-3xl font-serif font-bold">Profissionais</h2>
                <p className="text-sm opacity-60">Gerencie a equipe e as especialidades de cada profissional.</p>
              </div>
            </div>

            <div className="space-y-4">
              <label className="text-xs font-black uppercase opacity-40 ml-1">
                {profDeptFilter === 'all' 
                  ? 'Ordem Geral (Ajuste a prioridade movendo as profissionais)' 
                  : `Organizando Ordem para: ${(settings as any)[`${profDeptFilter}Label`] || profDeptFilter}`}
              </label>
              <div className="flex flex-wrap gap-2">
                <button 
                  onClick={() => setProfDeptFilter('all')}
                  className={cn(
                    "px-4 py-2 rounded-xl text-[10px] font-black border transition-all shadow-sm",
                    profDeptFilter === 'all' ? "bg-black text-white border-black" : "bg-white/80 text-black border-gray-200"
                  )}
                >
                  TODAS
                </button>
                {[
                  { id: 'hair', label: settings.hairLabel || 'Cabelo', active: settings.showHair !== false },
                  { id: 'makeup', label: settings.makeupLabel || 'Make', active: settings.showMakeup !== false },
                  { id: 'nails', label: settings.nailsLabel || 'Unha', active: settings.showNails !== false },
                  { id: 'spa', label: settings.spaLabel || 'Spa', active: settings.showSpa !== false },
                  { id: 'clinic', label: settings.clinicLabel || 'Clinic', active: settings.showClinic !== false },
                  { id: 'aesthetic', label: settings.aestheticLabel || 'Estética', active: settings.showAesthetic !== false }
                ].filter(d => d.active).map(dept => (
                  <button 
                    key={dept.id}
                    onClick={() => setProfDeptFilter(dept.id as any)}
                    className={cn(
                      "px-4 py-2 rounded-xl text-[10px] font-black border transition-all shadow-sm",
                      profDeptFilter === dept.id ? "bg-black text-white border-black" : "bg-white/80 text-black border-gray-200"
                    )}
                  >
                    {dept.label.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleAddProfessional} className="glass p-8 rounded-3xl space-y-6 shadow-xl border-white/40">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase opacity-40 ml-1">Nome da Profissional</label>
                    <input 
                      type="text" 
                      className="w-full p-4 rounded-2xl border-white bg-white/50 focus:bg-white transition-all outline-none ring-primary/20 focus:ring-4" 
                      value={newProfessional.name} 
                      onChange={e => setNewProfessional({...newProfessional, name: e.target.value})} 
                      placeholder="Nome completo"
                      required
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="text-xs font-black uppercase opacity-40 ml-1 block">Especialidades (Onde ela vai aparecer)</label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { id: 'hair', label: settings.hairLabel || 'Cabelo', active: settings.showHair !== false },
                        { id: 'makeup', label: settings.makeupLabel || 'Make', active: settings.showMakeup !== false },
                        { id: 'nails', label: settings.nailsLabel || 'Unha', active: settings.showNails !== false },
                        { id: 'spa', label: settings.spaLabel || 'Spa', active: settings.showSpa !== false },
                        { id: 'clinic', label: settings.clinicLabel || 'Clinic', active: settings.showClinic !== false },
                        { id: 'aesthetic', label: settings.aestheticLabel || 'Estética', active: settings.showAesthetic !== false }
                      ].filter(dept => dept.active).map(dept => (
                        <button 
                          key={dept.id}
                          type="button"
                          onClick={() => {
                            const current = newProfessional.departments || [];
                            if (current.includes(dept.id as any)) {
                              setNewProfessional({...newProfessional, departments: current.filter(d => d !== dept.id)});
                            } else {
                              setNewProfessional({...newProfessional, departments: [...current, dept.id as any]});
                            }
                          }}
                          className={cn(
                            "px-4 py-2 rounded-xl text-xs font-bold border transition-all shadow-sm",
                            newProfessional.departments?.includes(dept.id as any) 
                              ? "bg-black text-white border-black scale-105" 
                              : "bg-white/80 text-black border-gray-200 hover:bg-white"
                          )}
                        >
                          {dept.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="flex items-center gap-6">
                    <div className="w-28 h-28 rounded-full bg-white border-2 border-white overflow-hidden flex items-center justify-center shadow-lg shrink-0">
                      {newProfessional.avatar ? <img src={newProfessional.avatar} className="w-full h-full object-cover" /> : <Users className="text-gray-200" size={40} />}
                    </div>
                    <div className="flex flex-col gap-3">
                      <input type="file" id="prof-avatar" accept="image/*" onChange={e => handleFileChange(e, (b64) => setNewProfessional({...newProfessional, avatar: b64}), true)} className="hidden" />
                      <label htmlFor="prof-avatar" className="px-5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-black cursor-pointer hover:bg-gray-50 text-black shadow-sm transition-all active:scale-95">Escolher Foto</label>
                      <p className="text-[10px] opacity-40 font-medium">Recomendado: 400x400px</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase opacity-40 ml-1">Exibir no Aplicativo</label>
                    <div className="flex items-center gap-4">
                      <button 
                        type="button"
                        onClick={() => setNewProfessional({...newProfessional, isActive: !newProfessional.isActive})}
                        className={cn("px-6 py-3 rounded-xl text-xs font-black border transition-all shadow-sm", newProfessional.isActive ? "bg-green-50 text-green-600 border-green-200" : "bg-red-50 text-red-600 border-red-200")}
                      >
                        {newProfessional.isActive ? 'PROFISSIONAL ATIVA' : 'PROFISSIONAL INATIVA'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex gap-4 pt-6 border-t border-black/5">
                <button type="submit" className="flex-grow py-4 rounded-2xl font-black shadow-xl transition-all hover:scale-[1.01] active:scale-95" style={{ backgroundColor: settings.primaryColor, color: getContrastColor(settings.primaryColor) }}>
                  {isEditingProfessional ? 'SALVAR ALTERAÇÕES' : 'CADASTRAR PROFISSIONAL'}
                </button>
                {isEditingProfessional && (
                  <button type="button" onClick={() => setIsEditingProfessional(null)} className="px-10 py-4 bg-white border border-gray-300 rounded-2xl font-bold hover:bg-gray-50 transition-all">CANCELAR</button>
                )}
              </div>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {professionals
                .filter(p => profDeptFilter === 'all' || p.departments.includes(profDeptFilter as any))
                .sort((a, b) => {
                  if (profDeptFilter === 'all') return a.order - b.order;
                  const orderA = a.deptOrder?.[profDeptFilter] ?? a.order ?? 0;
                  const orderB = b.deptOrder?.[profDeptFilter] ?? b.order ?? 0;
                  return orderA - orderB;
                })
                .map((prof, idx, filteredProfs) => (
                <div key={prof.id} className="glass p-6 rounded-3xl border border-white/50 flex flex-col gap-6 shadow-md hover:shadow-lg transition-all group">
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 rounded-full bg-white border-2 border-white overflow-hidden shadow-md shrink-0">
                      <img src={prof.avatar || DEFAULT_LOGO} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-grow">
                      <h4 className="font-bold text-xl leading-tight">{prof.name}</h4>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {prof.departments.map(d => (
                          <span key={d} className="text-[9px] bg-black text-white px-2 py-0.5 rounded-full font-black uppercase opacity-70">
                            {(settings as any)[`${d}Label`] || d}
                            {profDeptFilter !== 'all' && prof.deptOrder?.[d] !== undefined && (
                              <span className="ml-1 opacity-50">#{prof.deptOrder[d]}</span>
                            )}
                          </span>
                        ))}
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <span className={cn("inline-block w-2 h-2 rounded-full", prof.isActive ? "bg-green-500" : "bg-red-500")}></span>
                        <span className="text-[10px] font-black uppercase opacity-40">{prof.isActive ? 'Ativa' : 'Inativa'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-black/5">
                    <div className="flex items-center gap-1.5">
                      <button 
                        onClick={() => {
                          const prevIdx = idx - 1;
                          if (prevIdx >= 0) {
                            const prevProf = filteredProfs[prevIdx];
                            if (profDeptFilter === 'all') {
                              updateDoc(doc(db, 'profissionais', prof.id), { order: prevProf.order });
                              updateDoc(doc(db, 'profissionais', prevProf.id), { order: prof.order });
                            } else {
                              const dept = profDeptFilter;
                              const currentOrder = prof.deptOrder?.[dept] ?? prof.order ?? 0;
                              const prevOrder = prevProf.deptOrder?.[dept] ?? prevProf.order ?? 0;
                              updateDoc(doc(db, 'profissionais', prof.id), { [`deptOrder.${dept}`]: prevOrder });
                              updateDoc(doc(db, 'profissionais', prevProf.id), { [`deptOrder.${dept}`]: currentOrder });
                            }
                          }
                        }} 
                        disabled={idx === 0} 
                        className="p-2 rounded-xl border bg-white/50 hover:bg-black hover:text-white disabled:opacity-20 transition-all shadow-sm"
                        title="Mover para cima"
                      >
                        <ArrowUp size={16} />
                      </button>
                      <button 
                         onClick={() => {
                          const nextIdx = idx + 1;
                          if (nextIdx < filteredProfs.length) {
                            const nextProf = filteredProfs[nextIdx];
                            if (profDeptFilter === 'all') {
                              updateDoc(doc(db, 'profissionais', prof.id), { order: nextProf.order });
                              updateDoc(doc(db, 'profissionais', nextProf.id), { order: prof.order });
                            } else {
                              const dept = profDeptFilter;
                              const currentOrder = prof.deptOrder?.[dept] ?? prof.order ?? 0;
                              const nextOrder = nextProf.deptOrder?.[dept] ?? nextProf.order ?? 0;
                              updateDoc(doc(db, 'profissionais', prof.id), { [`deptOrder.${dept}`]: nextOrder });
                              updateDoc(doc(db, 'profissionais', nextProf.id), { [`deptOrder.${dept}`]: currentOrder });
                            }
                          }
                        }} 
                        disabled={idx === filteredProfs.length - 1} 
                        className="p-2 rounded-xl border bg-white/50 hover:bg-black hover:text-white disabled:opacity-20 transition-all shadow-sm"
                        title="Mover para baixo"
                      >
                        <ArrowDown size={16} />
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => { setIsEditingProfessional(prof); setNewProfessional(prof); window.scrollTo({ top: 0, behavior: 'smooth' }); }} 
                        className="p-2.5 text-blue-600 bg-blue-50 border border-blue-100 rounded-xl hover:bg-blue-100 transition-all"
                      >
                        <Edit2 size={18} />
                      </button>
                      <button 
                        onClick={async () => {
                          if (confirm('Excluir esta profissional permanentemente?')) {
                            await deleteDoc(doc(db, 'profissionais', prof.id));
                            toast.success('Profissional excluída.');
                          }
                        }} 
                        className="p-2.5 text-red-600 bg-red-50 border border-red-100 rounded-xl hover:bg-red-100 transition-all"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {professionals.length === 0 && (
                <div className="col-span-full py-20 text-center glass rounded-3xl border-2 border-dashed border-black/5 opacity-40">
                  Nenhuma profissional cadastrada.
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'blacklist' && (
          <div className="space-y-8 pb-32">
            <div>
              <h2 className="text-3xl font-serif font-bold">Blacklist (Clientes Bloqueados)</h2>
              <p className="text-sm opacity-60">Impeça que determinados clientes façam novos agendamentos via WhatsApp ou pelo formulário.</p>
            </div>

            <form onSubmit={handleAddBlacklist} className="glass p-8 rounded-3xl space-y-6 shadow-xl border-white/40">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase opacity-40 ml-1">Celular / WhatsApp (Ex: (999) 999-9999)</label>
                  <input 
                    type="text" 
                    className="w-full p-4 rounded-2xl border-white bg-white/50 focus:bg-white transition-all outline-none" 
                    placeholder="(999) 999-9999" 
                    value={newBlacklist.phone} 
                    onChange={e => {
                      let val = e.target.value.replace(/\D/g, '');
                      if (val.length > 10) val = val.slice(0, 10);
                      if (val.length > 6) val = `(${val.slice(0, 3)}) ${val.slice(3, 6)}-${val.slice(6)}`;
                      else if (val.length > 3) val = `(${val.slice(0, 3)}) ${val.slice(3)}`;
                      setNewBlacklist({...newBlacklist, phone: val});
                    }} 
                    required 
                  />
                  <p className="text-[9px] opacity-40 px-1">O sistema bloqueará qualquer tentativa com este número exato.</p>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase opacity-40 ml-1">E-mail (Opcional)</label>
                  <input 
                    type="email" 
                    className="w-full p-4 rounded-2xl border-white bg-white/50 focus:bg-white transition-all outline-none" 
                    placeholder="E-mail principal" 
                    value={newBlacklist.email} 
                    onChange={e => setNewBlacklist({...newBlacklist, email: e.target.value})} 
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-black uppercase opacity-40 ml-1">Motivo do Bloqueio</label>
                <textarea 
                  className="w-full p-4 rounded-2xl border-white bg-white/50 focus:bg-white transition-all outline-none" 
                  rows={2} 
                  placeholder="Ex: Não comparece aos agendamentos sem avisar..."
                  value={newBlacklist.reason} 
                  onChange={e => setNewBlacklist({...newBlacklist, reason: e.target.value})} 
                />
              </div>
              <button type="submit" className="w-full py-4 rounded-2xl font-black shadow-xl" style={{ backgroundColor: settings.primaryColor, color: getContrastColor(settings.primaryColor) }}>
                {isEditingBlacklist ? <Save size={20} className="inline mr-2" /> : <Lock size={20} className="inline mr-2" />}
                {isEditingBlacklist ? 'SALVAR ALTERAÇÕES' : 'BLOQUEAR CLIENTE'}
              </button>
            </form>

            <div className="space-y-4">
              <h3 className="font-bold text-sm uppercase opacity-40 ml-2">Lista de Bloqueados ({blacklist.length})</h3>
              {blacklist.map(record => (
                <div key={record.id} className="glass p-5 rounded-3xl flex items-center justify-between border-red-50 bg-red-50/20 hover:bg-red-50/30 transition-all">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-red-100 flex items-center justify-center text-red-600 shadow-sm border border-red-200/50">
                      <Lock size={20} />
                    </div>
                    <div>
                      <h4 className="font-bold text-lg text-red-900 tracking-tight">{record.phone}</h4>
                      <div className="flex flex-wrap gap-3 text-xs">
                        {record.email && <span className="opacity-60">{record.email}</span>}
                        {record.email && record.reason && <span className="opacity-20">•</span>}
                        {record.reason && <span className="italic opacity-60 font-medium">"{record.reason}"</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => { 
                        setIsEditingBlacklist(record); 
                        setNewBlacklist(record); 
                        window.scrollTo({ top: 0, behavior: 'smooth' }); 
                      }} 
                      className="p-3 text-blue-600 bg-white border border-blue-100 rounded-xl hover:bg-blue-50 transition-all shadow-sm"
                    >
                      <Edit2 size={18} />
                    </button>
                    <button 
                      onClick={async () => {
                        if (confirm('Deseja remover este cliente do bloqueio?')) {
                          await deleteDoc(doc(db, 'blacklist', record.id));
                          toast.success('Cliente desbloqueado.');
                        }
                      }} 
                      className="p-3 text-red-600 bg-white border border-red-100 rounded-xl hover:bg-red-50 transition-all shadow-sm"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))}
              {blacklist.length === 0 && (
                <div className="text-center py-20 opacity-30 italic">Nenhum cliente bloqueado.</div>
              )}
            </div>
          </div>
        )}
        {activeTab === 'settings' && (
          <div className="max-w-3xl space-y-8 pb-10">
            <h2 className="text-3xl font-serif font-bold">Settings</h2>
            <div className="glass p-6 rounded-2xl space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase opacity-60">Logo</label>
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 rounded-full bg-white p-1 border border-gray-200 flex items-center justify-center overflow-hidden shadow-sm">
                      <img src={settings?.logo} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    </div>
                    <div className="flex flex-col gap-2">
                      <div className="flex gap-2">
                        <input type="file" id="logo-upload" accept="image/*" onChange={e => handleFileChange(e, (b64) => setSettings({...settings, logo: b64}))} className="hidden" />
                        <label htmlFor="logo-upload" className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-xs font-bold cursor-pointer hover:bg-gray-50 text-black">Select Image</label>
                        <button 
                          onClick={() => setSettings({...settings, logo: DEFAULT_LOGO})}
                          className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-xs font-bold hover:bg-gray-50 text-black"
                        >
                          Reset to Default
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase opacity-60">Primary Color</label>
                  <div className="flex items-center gap-3">
                    <input type="color" value={settings?.primaryColor || '#865d39'} onChange={e => setSettings({...settings, primaryColor: e.target.value})} className="w-12 h-12 p-1 rounded-lg cursor-pointer border border-gray-200" />
                    <input type="text" className="flex-grow p-3 rounded-xl border border-gray-300 font-mono text-sm bg-white/50" value={settings?.primaryColor || ''} onChange={e => setSettings({...settings, primaryColor: e.target.value})} />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase opacity-60">Glass Background Color</label>
                  <div className="flex items-center gap-3">
                    <input type="color" value={settings?.glassColor || '#ffffff'} onChange={e => setSettings({...settings, glassColor: e.target.value})} className="w-12 h-12 p-1 rounded-lg cursor-pointer border border-gray-200" />
                    <input type="text" className="flex-grow p-3 rounded-xl border border-gray-300 font-mono text-sm bg-white/50" value={settings?.glassColor || ''} onChange={e => setSettings({...settings, glassColor: e.target.value})} />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase opacity-60">Text Color</label>
                  <div className="flex items-center gap-3">
                    <input type="color" value={settings?.textColor || '#000000'} onChange={e => setSettings({...settings, textColor: e.target.value})} className="w-12 h-12 p-1 rounded-lg cursor-pointer border border-gray-200" />
                    <input type="text" className="flex-grow p-3 rounded-xl border border-gray-300 font-mono text-sm bg-white/50" value={settings?.textColor || ''} onChange={e => setSettings({...settings, textColor: e.target.value})} />
                  </div>
                </div>
              </div>

              <div className="space-y-6 pt-6 border-t border-black/5">
                <div className="flex items-center gap-2 mb-2">
                  <Layers size={18} className="opacity-60" />
                  <h3 className="text-lg font-serif font-bold">Departments Personalization</h3>
                </div>
                <p className="text-xs opacity-50 -mt-4">Change names and icons on the client home screen.</p>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[
                    { key: 'nails', defaultLabel: 'Nails', icon: Sparkles }
                  ].map(dept => (
                    <div key={dept.key} className="space-y-4 p-4 glass rounded-2xl border border-white">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <dept.icon size={16} />
                          <span className="text-xs font-bold uppercase tracking-wider">{(settings as any)[`${dept.key}Label`] || dept.defaultLabel}</span>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input 
                            type="checkbox" 
                            className="sr-only peer" 
                            checked={(settings as any)[`show${dept.key.charAt(0).toUpperCase() + dept.key.slice(1)}`] !== false}
                            onChange={e => setSettings({...settings, [`show${dept.key.charAt(0).toUpperCase() + dept.key.slice(1)}`]: e.target.checked})}
                          />
                          <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-green-600"></div>
                        </label>
                      </div>
                      
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold opacity-40 uppercase">Department Name</label>
                        <input 
                          type="text" 
                          className="w-full p-2 text-sm rounded-lg border border-gray-200" 
                          value={(settings as any)[`${dept.key}Label`] || dept.defaultLabel} 
                          onChange={e => setSettings({...settings, [`${dept.key}Label`]: e.target.value})} 
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold opacity-40 uppercase">Image/Icon</label>
                        <div className="flex items-center gap-2">
                          <div className="w-10 h-10 rounded border bg-white overflow-hidden flex items-center justify-center">
                            <img 
                              src={(settings as any)[`${dept.key}Icon`] || settings.logo} 
                              alt="Preview" 
                              className="w-full h-full object-cover" 
                              referrerPolicy="no-referrer"
                            />
                          </div>
                          <input type="file" id={`sett-${dept.key}-icon`} accept="image/*" className="hidden" onChange={e => handleFileChange(e, (b64) => setSettings({...settings, [`${dept.key}Icon`]: b64}))} />
                          <label htmlFor={`sett-${dept.key}-icon`} className="px-3 py-1 bg-white border rounded text-[10px] font-bold hover:bg-gray-50 cursor-pointer">Change</label>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase opacity-60">Brand Name</label>
                  <textarea 
                    rows={2}
                    className="w-full p-3 rounded-xl border border-gray-300 resize-none" 
                    value={settings?.brandName || ''} 
                    onChange={e => handleBrandNameChange(e.target.value)} 
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase opacity-60">Slug (URL)</label>
                  <input type="text" className="w-full p-3 rounded-xl border border-gray-300" value={settings?.slug || ''} onChange={e => setSettings({...settings, slug: slugify(e.target.value)})} />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="grid grid-cols-3 gap-2">
                <div className="space-y-2 col-span-1">
                  <label className="text-sm font-bold uppercase opacity-60">Country Code</label>
                  <select className="w-full p-3 rounded-xl border border-gray-300 bg-white" value={settings?.whatsappCountryCode || ''} onChange={e => {
                    const newDdi = e.target.value;
                    setSettings(prev => ({ ...prev, whatsappCountryCode: newDdi }));
                  }}>
                    <option value="+1">USA (+1)</option>
                    <option value="+55">BR (+55)</option>
                  </select>
                </div>
                <div className="space-y-2 col-span-2">
                  <label className="text-sm font-bold uppercase opacity-60">WhatsApp Number</label>
                  <input type="text" className="w-full p-3 rounded-xl border border-gray-300" value={settings?.whatsappNumber || ''} onChange={e => handleWhatsappChange(e.target.value)} />
                </div>
              </div>
            </div>

            <div className="space-y-2">
                <label className="text-sm font-bold uppercase opacity-60">Slogan</label>
                <textarea rows={2} className="w-full p-3 rounded-xl border border-gray-300" value={settings?.slogan || ''} onChange={e => setSettings({...settings, slogan: e.target.value})} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold uppercase opacity-60">Welcome Pop-up Slogan</label>
                <textarea 
                  rows={2} 
                  className="w-full p-3 rounded-xl border border-gray-300" 
                  value={settings?.welcomeSlogan || ''} 
                  placeholder="Welcome to your moment of care. Choose how you want to start:"
                  onChange={e => setSettings({...settings, welcomeSlogan: e.target.value})} 
                />
              </div>

              <div className="space-y-4 pt-4 border-t border-black/5">
                <label className="text-sm font-bold uppercase opacity-60">Setores / Atividades Ativas</label>
                <div className="p-4 rounded-xl bg-orange-50/50 border border-orange-100 text-xs text-orange-850 font-medium leading-relaxed">
                  O aplicativo <strong className="font-bold">EASY NAILS</strong> está otimizado exclusivamente para serviços de <strong className="font-bold">UNHAS (Nails)</strong>. Outros setores foram desativados e removidos para garantir uma experiência simplificada.
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-black/5">
                <label className="text-sm font-bold uppercase opacity-60">Slogan para Unhas (Nails)</label>
                <div className="space-y-2 max-w-md">
                  <label className="text-[10px] font-bold opacity-40 uppercase">EASY NAILS - Slogan</label>
                  <textarea rows={3} className="w-full p-3 rounded-xl border border-gray-300 text-xs" value={settings.nailsSlogan || ''} onChange={e => setSettings({...settings, nailsSlogan: e.target.value})} placeholder="Ex: Cuidado, elegância e beleza para suas unhas." />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase opacity-60">WhatsApp Message (Post Scheduling)</label>
                  <textarea rows={3} className="w-full p-3 rounded-xl border border-gray-300 text-sm" value={settings?.whatsappClosingMessage || ''} onChange={e => setSettings({...settings, whatsappClosingMessage: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase opacity-60">WhatsApp Message (Post Service)</label>
                  <textarea rows={3} className="w-full p-3 rounded-xl border border-gray-300 text-sm" value={settings?.whatsappPostAtendimentoMessage || ''} onChange={e => setSettings({...settings, whatsappPostAtendimentoMessage: e.target.value})} />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-black/5">
                <div className="space-y-4">
                  <h3 className="text-sm font-bold uppercase opacity-60">Info Block 1 (Checkout)</h3>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold opacity-40 uppercase">Title</label>
                    <input type="text" className="w-full p-3 rounded-xl border border-gray-300 text-sm" value={settings?.infoBlock1Title || ''} onChange={e => setSettings({...settings, infoBlock1Title: e.target.value})} placeholder="Ex: YOUR DATA IS SECURE" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold opacity-40 uppercase">Text</label>
                    <textarea rows={2} className="w-full p-3 rounded-xl border border-gray-300 text-sm" value={settings?.infoBlock1Text || ''} onChange={e => setSettings({...settings, infoBlock1Text: e.target.value})} placeholder="Ex: We use your information only for contact..." />
                  </div>
                </div>
                <div className="space-y-4">
                  <h3 className="text-sm font-bold uppercase opacity-60">Info Block 2 (Checkout)</h3>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold opacity-40 uppercase">Title</label>
                    <input type="text" className="w-full p-3 rounded-xl border border-gray-300 text-sm" value={settings?.infoBlock2Title || ''} onChange={e => setSettings({...settings, infoBlock2Title: e.target.value})} placeholder="Ex: ALMOST THERE!" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold opacity-40 uppercase">Text</label>
                    <textarea rows={2} className="w-full p-3 rounded-xl border border-gray-300 text-sm" value={settings?.infoBlock2Text || ''} onChange={e => setSettings({...settings, infoBlock2Text: e.target.value})} placeholder="Ex: After filling out, our team will contact you..." />
                  </div>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-black/5">
                <h3 className="text-lg font-serif font-bold">Reminder Templates</h3>
                <p className="text-[10px] opacity-40 uppercase font-black">Use tags: {"{nome}"}, {"{marca}"}, {"{data}"}, {"{detalhes}"}</p>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold uppercase opacity-60">Today's Reminder</label>
                    <textarea 
                      rows={5} 
                      className="w-full p-3 rounded-xl border border-gray-300 text-sm" 
                      value={settings?.reminderTemplateToday || ''} 
                      placeholder={`Ex: Hello {nome}! Confirming your appointment at {marca}.\n{detalhes}`}
                      onChange={e => setSettings({...settings, reminderTemplateToday: e.target.value})} 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold uppercase opacity-60">48h Reminder</label>
                    <textarea 
                      rows={5} 
                      className="w-full p-3 rounded-xl border border-gray-300 text-sm" 
                      value={settings?.reminderTemplate48h || ''} 
                      placeholder={`Ex: Hello {nome}! Just reminding you of your appointment on {data}.\n{detalhes}`}
                      onChange={e => setSettings({...settings, reminderTemplate48h: e.target.value})} 
                    />
                  </div>
                </div>
              </div>

              {/* Custom Message Card Section */}
              <div className="bg-white/50 p-8 rounded-3xl space-y-6 border border-white">
                <div className="flex items-center gap-3 border-b border-black/5 pb-4">
                  <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                    <MessageSquare size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Card de Mensagem Personalizada</h3>
                    <p className="text-xs opacity-50 font-medium">Configure um card especial na Agenda Unificada</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase opacity-40 ml-1">Título do Card</label>
                    <input 
                      type="text" 
                      className="w-full p-4 rounded-2xl border-white bg-white/50 focus:bg-white transition-all outline-none" 
                      value={settings.customMessageCardTitle || ''} 
                      onChange={e => setSettings({...settings, customMessageCardTitle: e.target.value})} 
                      placeholder="Ex: Aviso Importante"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase opacity-40 ml-1">Link do Botão (Opcional)</label>
                    <input 
                      type="text" 
                      className="w-full p-4 rounded-2xl border-white bg-white/50 focus:bg-white transition-all outline-none" 
                      value={settings.customMessageCardUrl || ''} 
                      onChange={e => setSettings({...settings, customMessageCardUrl: e.target.value})} 
                      placeholder="Ex: https://..."
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-black uppercase opacity-40 ml-1">Mensagem do Card</label>
                  <textarea 
                    className="w-full p-4 rounded-2xl border-white bg-white/50 focus:bg-white transition-all outline-none min-h-[100px]" 
                    value={settings.customMessageCardText || ''} 
                    onChange={e => setSettings({...settings, customMessageCardText: e.target.value})} 
                    placeholder="Sua mensagem personalizada aqui..."
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold uppercase opacity-60">Background Image</label>
                <div className="flex items-center gap-4">
                  {settings?.backgroundImage && (
                    <div className="w-20 h-12 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center overflow-hidden shadow-sm">
                      <img src={settings?.backgroundImage} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    </div>
                  )}
                  <input type="file" id="bg-upload" accept="image/*" onChange={e => handleFileChange(e, (b64) => setSettings({...settings, backgroundImage: b64}))} className="hidden" />
                  <label htmlFor="bg-upload" className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-xs font-bold cursor-pointer hover:bg-gray-50 text-black">Select Image</label>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold uppercase opacity-60">Admin Password</label>
                <input type="text" className="w-full p-3 rounded-xl border border-gray-300" value={settings?.adminPassword || ''} onChange={e => setSettings({...settings, adminPassword: e.target.value})} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase opacity-60">Zelle QR</label>
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-lg bg-white p-1 border border-gray-200 flex items-center justify-center overflow-hidden shadow-sm">
                      {settings?.zelleQR ? (
                        <img src={settings.zelleQR} alt="Zelle QR" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="text-[10px] text-center opacity-40">No QR</div>
                      )}
                    </div>
                    <div className="flex flex-col gap-1">
                      <input type="file" id="zelle-upload" accept="image/*" onChange={e => handleFileChange(e, (b64) => setSettings({...settings, zelleQR: b64}))} className="hidden" />
                      <label htmlFor="zelle-upload" className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-[10px] font-bold cursor-pointer hover:bg-gray-50 text-black">Select</label>
                      {settings?.zelleQR && (
                        <button onClick={() => setSettings({...settings, zelleQR: ''})} className="text-[10px] text-red-500 font-bold hover:underline">Remove</button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase opacity-60">Venmo QR</label>
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-lg bg-white p-1 border border-gray-200 flex items-center justify-center overflow-hidden shadow-sm">
                      {settings?.venmoQR ? (
                        <img src={settings.venmoQR} alt="Venmo QR" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="text-[10px] text-center opacity-40">No QR</div>
                      )}
                    </div>
                    <div className="flex flex-col gap-1">
                      <input type="file" id="venmo-upload" accept="image/*" onChange={e => handleFileChange(e, (b64) => setSettings({...settings, venmoQR: b64}))} className="hidden" />
                      <label htmlFor="venmo-upload" className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-[10px] font-bold cursor-pointer hover:bg-gray-50 text-black">Select</label>
                      {settings?.venmoQR && (
                        <button onClick={() => setSettings({...settings, venmoQR: ''})} className="text-[10px] text-red-500 font-bold hover:underline">Remove</button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase opacity-60">PayPal QR</label>
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-lg bg-white p-1 border border-gray-200 flex items-center justify-center overflow-hidden shadow-sm">
                      {settings?.paypalQR ? (
                        <img src={settings.paypalQR} alt="PayPal QR" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="text-[10px] text-center opacity-40">No QR</div>
                      )}
                    </div>
                    <div className="flex flex-col gap-1">
                      <input type="file" id="paypal-upload" accept="image/*" onChange={e => handleFileChange(e, (b64) => setSettings({...settings, paypalQR: b64}))} className="hidden" />
                      <label htmlFor="paypal-upload" className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-[10px] font-bold cursor-pointer hover:bg-gray-50 text-black">Select</label>
                      {settings?.paypalQR && (
                        <button onClick={() => setSettings({...settings, paypalQR: ''})} className="text-[10px] text-red-500 font-bold hover:underline">Remove</button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase opacity-60">Debit Card QR</label>
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-lg bg-white p-1 border border-gray-200 flex items-center justify-center overflow-hidden shadow-sm">
                      {settings?.debitCardQR ? (
                        <img src={settings.debitCardQR} alt="Debit Card QR" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="text-[10px] text-center opacity-40">No QR</div>
                      )}
                    </div>
                    <div className="flex flex-col gap-1">
                      <input type="file" id="debit-upload" accept="image/*" onChange={e => handleFileChange(e, (b64) => setSettings({...settings, debitCardQR: b64}))} className="hidden" />
                      <label htmlFor="debit-upload" className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-[10px] font-bold cursor-pointer hover:bg-gray-50 text-black">Select</label>
                      {settings?.debitCardQR && (
                        <button onClick={() => setSettings({...settings, debitCardQR: ''})} className="text-[10px] text-red-500 font-bold hover:underline">Remove</button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase opacity-60">Credit Card QR</label>
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-lg bg-white p-1 border border-gray-200 flex items-center justify-center overflow-hidden shadow-sm">
                      {settings?.creditCardQR ? (
                        <img src={settings.creditCardQR} alt="Credit Card QR" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="text-[10px] text-center opacity-40">No QR</div>
                      )}
                    </div>
                    <div className="flex flex-col gap-1">
                      <input type="file" id="credit-upload" accept="image/*" onChange={e => handleFileChange(e, (b64) => setSettings({...settings, creditCardQR: b64}))} className="hidden" />
                      <label htmlFor="credit-upload" className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-[10px] font-bold cursor-pointer hover:bg-gray-50 text-black">Select</label>
                      {settings?.creditCardQR && (
                        <button onClick={() => setSettings({...settings, creditCardQR: ''})} className="text-[10px] text-red-500 font-bold hover:underline">Remove</button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase opacity-60">PIX QR</label>
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-lg bg-white p-1 border border-gray-200 flex items-center justify-center overflow-hidden shadow-sm">
                      {settings?.pixQR ? (
                        <img src={settings.pixQR} alt="PIX QR" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="text-[10px] text-center opacity-40">No QR</div>
                      )}
                    </div>
                    <div className="flex flex-col gap-1">
                      <input type="file" id="pix-upload" accept="image/*" onChange={e => handleFileChange(e, (b64) => setSettings({...settings, pixQR: b64}))} className="hidden" />
                      <label htmlFor="pix-upload" className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-[10px] font-bold cursor-pointer hover:bg-gray-50 text-black">Select</label>
                      {settings?.pixQR && (
                        <button onClick={() => setSettings({...settings, pixQR: ''})} className="text-[10px] text-red-500 font-bold hover:underline">Remove</button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="glass rounded-3xl p-8 space-y-4">
                <h3 className="text-2xl font-serif font-medium">Application Link</h3>
                <div className="flex items-center gap-4">
                  <div className="flex-grow glass p-4 rounded-2xl font-mono text-sm break-all">{`${window.location.origin}/?slug=${settings?.slug || 'easy-beauty'}`}</div>
                  <button onClick={copyLink} className="font-bold text-sm">{copied ? 'COPIED!' : 'COPY'}</button>
                </div>
              </div>

              <div className="flex flex-wrap gap-4">
                <button onClick={saveSettings} disabled={isSaving} className="flex items-center gap-2 px-8 py-3 rounded-xl font-bold shadow-lg disabled:opacity-50" style={{ backgroundColor: settings?.primaryColor || '#865d39', color: getContrastColor(settings?.primaryColor || '#865d39') }}>
                  {isSaving ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />} Save Settings
                </button>
              </div>
            </div>
          </div>
        )}
        {activeTab === 'holidays' && (
          <div className="max-w-3xl space-y-8">
            <div>
              <h2 className="text-3xl font-serif font-bold">Holidays and Closures</h2>
              <p className="text-sm opacity-60">Specific dates when specific departments or the entire salon will be closed.</p>
            </div>
            
            <div className="glass p-6 rounded-2xl space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold opacity-60">Select Date</label>
                  <input 
                    type="date" 
                    className="w-full p-3 rounded-xl border border-gray-300" 
                    value={newHolidayDate} 
                    onChange={e => setNewHolidayDate(e.target.value)} 
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold opacity-60">Affected Departments</label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'all', label: 'Todos' },
                      { id: 'nails', label: settings.nailsLabel || 'Unhas', active: true }
                    ].filter(d => d.id === 'all' || d.active).map(dept => (
                      <button 
                        key={dept.id}
                        onClick={() => {
                          if (dept.id === 'all') {
                            setNewHolidayDepts(['all']);
                          } else {
                            const newDepts = newHolidayDepts.filter(d => d !== 'all');
                            if (newDepts.includes(dept.id as any)) {
                              setNewHolidayDepts(newDepts.filter(d => d !== dept.id));
                            } else {
                              setNewHolidayDepts([...newDepts, dept.id as any]);
                            }
                          }
                        }}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-xs font-bold border transition-all",
                          newHolidayDepts.includes(dept.id as any) 
                            ? "bg-black text-white border-black" 
                            : "bg-white text-black border-gray-200"
                        )}
                      >
                        {dept.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <button 
                onClick={() => {
                  if (!newHolidayDate || newHolidayDepts.length === 0) {
                    toast.error('Please fill the date and select at least one department');
                    return;
                  }
                  const hObj: Holiday = { date: newHolidayDate, departments: newHolidayDepts };
                  const currentHolidays = settings.holidays || [];
                  setSettings({...settings, holidays: [...currentHolidays, hObj]});
                  setNewHolidayDate('');
                  setNewHolidayDepts(['all']);
                  toast.success('Closure added!');
                }}
                className="w-full py-4 rounded-xl text-white font-bold shadow-lg" 
                style={{ backgroundColor: settings.primaryColor }}
              >
                Add Closure
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {settings.holidays?.map((h, idx) => {
                const isLegacy = typeof h === 'string';
                const date = isLegacy ? h : h.date;
                const depts = isLegacy ? ['all'] : h.departments;
                const deptLabels = { 
                  all: 'Todos', 
                  hair: settings.hairLabel || 'Hair', 
                  makeup: settings.makeupLabel || 'Makeup', 
                  nails: settings.nailsLabel || 'Nails',
                  spa: settings.spaLabel || 'Spa',
                  clinic: settings.clinicLabel || 'Clinic',
                  aesthetic: settings.aestheticLabel || 'Estética'
                };

                return (
                  <div key={idx} className="glass p-4 rounded-xl flex items-center justify-between border border-red-100 italic">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-3">
                        <Calendar size={16} className="text-red-500" />
                        <span className="font-bold text-sm">
                          {new Date(date + 'T12:00:00').toLocaleDateString('en-US')}
                        </span>
                      </div>
                      <div className="flex gap-1 ml-7">
                        {depts.map(d => (
                          <span key={d} className="px-2 py-0.5 bg-red-50 text-red-600 text-[10px] font-bold rounded-full border border-red-100">
                            {deptLabels[d as keyof typeof deptLabels]}
                          </span>
                        ))}
                      </div>
                    </div>
                    <button 
                      onClick={() => {
                        setSettings({...settings, holidays: settings.holidays?.filter((_, i) => i !== idx)});
                        toast.success('Closure removed');
                      }}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                );
              })}
              {(!settings.holidays || settings.holidays.length === 0) && (
                <div className="col-span-full py-10 text-center opacity-40 italic">
                  No manual closures added.
                </div>
              )}
            </div>
            
            <div className="pt-6">
              <button onClick={saveSettings} className="px-8 py-3 rounded-xl font-bold shadow-lg" style={{ backgroundColor: settings.primaryColor, color: getContrastColor(settings.primaryColor) }}>
                Save Holiday Changes
              </button>
            </div>
          </div>
        )}

        {activeTab === 'seo' && (
          <div className="max-w-4xl space-y-8 pb-20">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h2 className="text-3xl font-serif font-bold flex items-center gap-2">
                  <SparklesAI className="text-pink-500" /> SEO & Marketing AI Assistant
                </h2>
                <p className="text-sm opacity-60">Use Artificial Intelligence to attract more customers through Google.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
              <div className="space-y-6">
                <div className="glass p-6 rounded-3xl space-y-4 border-2" style={{ borderColor: settings.primaryColor + '20' }}>
                  <div className="flex items-center gap-2 mb-2">
                    <div className="p-2 rounded-lg bg-black text-white">
                      <Globe size={18} />
                    </div>
                    <h3 className="font-bold">What is your salon?</h3>
                  </div>
                  <p className="text-xs opacity-60 leading-relaxed">
                    Describe your business in detail. The more info you give (location, specialties, unique factors), the better the SEO report will be.
                  </p>
                  <textarea 
                    className="w-full p-4 rounded-xl border border-gray-200 bg-white/50 focus:bg-white transition-all outline-none min-h-[150px] text-sm"
                    placeholder="Ex: Beauty salon located in Miami, specialized in blonde highlights and laser hair removal. We have 10 years of experience and a luxurious environment..."
                    value={settings.businessDescription || ''}
                    onChange={(e) => setSettings({ ...settings, businessDescription: e.target.value })}
                  />
                  <button 
                    onClick={generateSEO}
                    disabled={isGeneratingSEO}
                    className="w-full py-4 rounded-xl text-white font-bold flex items-center justify-center gap-2 shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                    style={{ backgroundColor: settings.primaryColor }}
                  >
                    {isGeneratingSEO ? (
                      <>
                        <Loader2 className="animate-spin" size={18} />
                        Generating Smart Report...
                      </>
                    ) : (
                      <>
                        <SparklesAI size={18} />
                        Generate AI SEO Strategy
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-6 max-h-[80vh] overflow-y-auto pr-2 custom-scrollbar">
                {settings.seoHistory && settings.seoHistory.length > 0 ? (
                  settings.seoHistory.map((report, idx) => (
                    <motion.div 
                      key={report.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="glass p-8 rounded-3xl border border-white/40 shadow-xl overflow-hidden relative group"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="text-[10px] font-bold opacity-30 uppercase tracking-widest bg-black/5 px-2 py-1 rounded">
                          Generated on: {report.date}
                        </div>
                        <button 
                          onClick={() => deleteSEOReport(report.id)}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                          title="Delete report"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      
                      <div className="markdown-body text-sm">
                        <ReactMarkdown>{report.analysis}</ReactMarkdown>
                      </div>
                    </motion.div>
                  ))
                ) : (
                  <div className="h-64 flex flex-col items-center justify-center border-2 border-dashed border-black/5 rounded-3xl text-center p-8">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                      <SparklesAI size={32} className="text-gray-300" />
                    </div>
                    <p className="text-sm font-bold opacity-40">No reports saved.</p>
                    <p className="text-[10px] opacity-30 mt-1">Fill in the description on the left and click generate.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'working-hours' && (
          <div className="space-y-8">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
              <div>
                <h2 className="text-3xl font-serif font-bold">Horários de Atendimento</h2>
                <p className="text-sm opacity-60">Visualize e edite as agendas de cada profissional.</p>
              </div>

              <div className="flex bg-white rounded-xl border p-1 overflow-x-auto gap-1 shadow-sm font-sans">
                <button 
                  onClick={() => {
                    setWorkingHoursProfessionalId('studio');
                    setEditingProfHoursId(null);
                    setIsEditingStudio(false);
                  }}
                  className={cn(
                    "px-3 py-1 rounded-lg text-[10px] font-black uppercase transition-all whitespace-nowrap",
                    workingHoursProfessionalId === 'studio' ? "bg-black text-white shadow-md" : "hover:bg-gray-100 text-black/60"
                  )}
                >
                  Estúdio Geral
                </button>
                {professionals.map(prof => (
                  <button 
                    key={prof.id} 
                    onClick={() => {
                      setWorkingHoursProfessionalId(prof.id);
                      setEditingProfHoursId(null);
                      setIsEditingStudio(false);
                    }}
                    className={cn(
                      "px-3 py-1 rounded-lg text-[10px] font-black uppercase transition-all whitespace-nowrap",
                      workingHoursProfessionalId === prof.id ? "bg-black text-white shadow-md" : "hover:bg-gray-100 text-black/60"
                    )}
                  >
                    {prof.name.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-12 pb-32">
              {/* Horário Geral do Estúdio */}
              {workingHoursProfessionalId === 'studio' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="h-4 w-1 bg-black rounded-full" />
                      <h3 className="font-serif font-bold text-xl uppercase tracking-wider">Horário Geral do Estúdio</h3>
                    </div>
                    <button 
                      onClick={() => setIsEditingStudio(!isEditingStudio)}
                      className={cn(
                        "p-2 px-4 rounded-xl transition-all flex items-center gap-2 text-xs font-bold",
                        isEditingStudio ? "bg-green-100 text-green-700 ring-1 ring-green-200" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      )}
                    >
                      {isEditingStudio ? (
                        <><CheckCircle2 size={14} /> Finalizar Edição</>
                      ) : (
                        <><Edit2 size={14} /> Editar Horários do Estúdio</>
                      )}
                    </button>
                  </div>
                  
                  <div className="glass p-8 rounded-3xl space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const).map(day => {
                        const dayLabels: { [key: string]: string } = {
                          monday: 'Segunda', tuesday: 'Terça', wednesday: 'Quarta',
                          thursday: 'Quinta', friday: 'Sexta', saturday: 'Sábado', sunday: 'Domingo'
                        };
                        const schedule = settings.hairWorkingHours?.[day] || { isOpen: true, start: '09:00', end: '18:00' };

                        return (
                          <div key={day} className={cn(
                            "p-4 rounded-2xl border transition-all",
                            schedule.isOpen ? "bg-white/40 border-white/50 shadow-sm" : "bg-red-50/20 border-red-100/30 opacity-60"
                          )}>
                            <div className="flex justify-between items-center mb-3">
                              <span className="font-bold text-xs uppercase opacity-60 tracking-widest">{dayLabels[day]}</span>
                              <button 
                                disabled={!isEditingStudio}
                                onClick={() => {
                                  const studioHours = { ...(settings.hairWorkingHours || {}) };
                                  (studioHours as any)[day] = { ...schedule, isOpen: !schedule.isOpen };
                                  setSettings({ 
                                    ...settings, 
                                    hairWorkingHours: studioHours as any,
                                    makeupWorkingHours: studioHours as any,
                                    nailsWorkingHours: studioHours as any,
                                    spaWorkingHours: studioHours as any,
                                    clinicWorkingHours: studioHours as any,
                                    aestheticWorkingHours: studioHours as any,
                                    workingHours: studioHours as any
                                  });
                                }}
                                className={cn(
                                  "px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-tighter transition-all",
                                  schedule.isOpen ? "bg-green-500 text-white" : "bg-red-500 text-white",
                                  !isEditingStudio && "opacity-40"
                                )}
                              >
                                {schedule.isOpen ? 'Aberto' : 'Fechado'}
                              </button>
                            </div>
                            {schedule.isOpen ? (
                              <div className="flex items-center gap-1">
                                {isEditingStudio ? (
                                  <>
                                    <input type="time" className="flex-1 p-1 bg-white rounded-lg border-none text-[11px] font-bold shadow-sm focus:ring-1 focus:ring-black outline-none" value={schedule.start} onChange={e => {
                                      const studioHours = { ...(settings.hairWorkingHours || {}) };
                                      (studioHours as any)[day] = { ...schedule, start: e.target.value };
                                      setSettings({ 
                                        ...settings, 
                                        hairWorkingHours: studioHours as any,
                                        makeupWorkingHours: studioHours as any,
                                        nailsWorkingHours: studioHours as any,
                                        spaWorkingHours: studioHours as any,
                                        clinicWorkingHours: studioHours as any,
                                        aestheticWorkingHours: studioHours as any,
                                        workingHours: studioHours as any
                                      });
                                    }} />
                                    <span className="opacity-40 text-[9px]">às</span>
                                    <input type="time" className="flex-1 p-1 bg-white rounded-lg border-none text-[11px] font-bold shadow-sm focus:ring-1 focus:ring-black outline-none" value={schedule.end} onChange={e => {
                                      const studioHours = { ...(settings.hairWorkingHours || {}) };
                                      (studioHours as any)[day] = { ...schedule, end: e.target.value };
                                      setSettings({ 
                                        ...settings, 
                                        hairWorkingHours: studioHours as any,
                                        makeupWorkingHours: studioHours as any,
                                        nailsWorkingHours: studioHours as any,
                                        spaWorkingHours: studioHours as any,
                                        clinicWorkingHours: studioHours as any,
                                        aestheticWorkingHours: studioHours as any,
                                        workingHours: studioHours as any
                                      });
                                    }} />
                                  </>
                                ) : (
                                  <div className="flex-1 text-center font-bold text-sm bg-white/30 rounded-lg py-1 border border-white/20">
                                    {schedule.start} — {schedule.end}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="text-center py-1 opacity-20"><Lock size={14} className="mx-auto" /></div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {isEditingStudio && (
                      <button 
                        onClick={saveSettings} 
                        disabled={isSaving} 
                        className="px-8 py-3 rounded-xl text-white font-bold shadow-lg flex items-center gap-2 w-full justify-center" 
                        style={{ backgroundColor: settings.primaryColor }}
                      >
                        {isSaving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />} SALVAR TODAS AS ALTERAÇÕES DO ESTÚDIO
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Horários das Profissionais */}
              {workingHoursProfessionalId !== 'studio' && (
                <div className="space-y-8">
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-1 bg-black rounded-full" />
                    <h3 className="font-serif font-bold text-xl uppercase tracking-wider">Agendas Individuais</h3>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                    {professionals
                      .filter(p => workingHoursProfessionalId === 'all' || p.id === workingHoursProfessionalId)
                      .map(prof => (
                        <div key={prof.id} className="glass p-6 rounded-3xl space-y-4 border border-white/50 shadow-md">
                          <div className="flex items-center justify-between border-b border-black/5 pb-4">
                            <div className="flex items-center gap-4">
                              <div className="h-12 w-12 rounded-full overflow-hidden border-2 border-white shadow-sm">
                                <img src={prof.avatar || DEFAULT_LOGO} className="w-full h-full object-cover" />
                              </div>
                              <div>
                                <h4 className="font-bold text-lg">{prof.name}</h4>
                                <p className="text-[10px] opacity-40 font-black uppercase">{prof.departments.join(' • ')}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button 
                                onClick={() => {
                                  setOpeningSlotProfId(prof.id);
                                  setIsOpeningSlot(true);
                                }}
                                className="p-2 rounded-xl bg-black text-white hover:bg-black/90 transition-all text-xs font-bold flex items-center gap-2 shadow-sm"
                              >
                                <Calendar size={14} /> Abrir Vaga
                              </button>
                              {editingProfHoursId === prof.id && (
                                <button 
                                  onClick={async () => {
                                    if (confirm(`Deseja copiar todos os horários do estúdio para ${prof.name}?`)) {
                                      await updateDoc(doc(db, 'profissionais', prof.id), { 
                                        workingHours: settings.hairWorkingHours || {} 
                                      });
                                      toast.success(`Horários copiados do estúdio!`);
                                    }
                                  }}
                                  className="p-2 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 transition-all text-[10px] font-black uppercase flex items-center gap-1"
                                >
                                  <Copy size={12} /> Copiar do Estúdio
                                </button>
                              )}
                              <button 
                                onClick={() => setEditingProfHoursId(editingProfHoursId === prof.id ? null : prof.id)}
                                className={cn(
                                  "p-2 rounded-xl transition-all flex items-center gap-2 text-xs font-bold",
                                  editingProfHoursId === prof.id ? "bg-green-100 text-green-700 ring-1 ring-green-200" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                                )}
                              >
                                {editingProfHoursId === prof.id ? (
                                  <><Save size={14} /> Concluir</>
                                ) : (
                                  <><Edit2 size={14} /> Editar Horários</>
                                )}
                              </button>
                            </div>
                          </div>

                          {/* Lista de Vagas Extras */}
                          {horariosExtras.filter(h => h.profId === prof.id).length > 0 && (
                            <div className="pt-2 space-y-2">
                              <h5 className="text-[10px] font-black uppercase opacity-60 flex items-center gap-2">
                                <Calendar size={10} /> Vagas Manuais Abertas
                              </h5>
                              <div className="flex flex-wrap gap-2">
                                {horariosExtras
                                  .filter(h => h.profId === prof.id)
                                  .map(h => (
                                    <div key={h.id} className="bg-black/5 rounded-lg px-3 py-1.5 flex items-center gap-3 border border-black/5">
                                      <div className="flex flex-col">
                                        <span className="text-[10px] font-bold">{h.date}</span>
                                        <span className="text-[9px] opacity-60 font-medium">{h.start} - {h.end}</span>
                                      </div>
                                      <button 
                                        onClick={async () => {
                                          if (confirm('Deseja excluir esta vaga extra?')) {
                                            await deleteDoc(doc(db, 'horarios_extras', h.id));
                                            toast.success('Vaga excluída');
                                          }
                                        }}
                                        className="text-red-500 hover:text-red-700 transition-colors"
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    </div>
                                  ))
                                }
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                            {(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const).map(day => {
                              const dayShortLabels: { [key: string]: string } = {
                                monday: 'SEG', tuesday: 'TER', wednesday: 'QUA',
                                thursday: 'QUI', friday: 'SEX', saturday: 'SÁB', sunday: 'DOM'
                              };
                              const schedule = prof.workingHours?.[day] || settings.hairWorkingHours?.[day] || { isOpen: true, start: '09:00', end: '18:00' };

                              return (
                                <div key={day} className={cn(
                                  "p-2 rounded-xl flex flex-col items-center gap-1 transition-all",
                                  schedule.isOpen ? "bg-white/60" : "bg-red-50/20 opacity-50"
                                )}>
                                  <button 
                                    disabled={editingProfHoursId !== prof.id}
                                    onClick={() => {
                                      const profHours = { ...(prof.workingHours || {}) };
                                      (profHours as any)[day] = { ...schedule, isOpen: !schedule.isOpen };
                                      updateDoc(doc(db, 'profissionais', prof.id), { workingHours: profHours });
                                    }}
                                    className={cn(
                                      "w-full text-center transition-all",
                                      editingProfHoursId === prof.id ? "cursor-pointer hover:scale-105" : "cursor-default"
                                    )}
                                  >
                                    <span className={cn(
                                      "text-[10px] font-black block mb-1",
                                      schedule.isOpen ? "text-gray-500" : "text-red-400"
                                    )}>{dayShortLabels[day]}</span>
                                    <div className={cn(
                                      "w-2 h-2 rounded-full mx-auto",
                                      schedule.isOpen ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)]" : "bg-red-500"
                                    )} />
                                  </button>
                                  
                                  {schedule.isOpen ? (
                                    <div className="flex flex-col gap-1 w-full mt-1">
                                      {editingProfHoursId === prof.id ? (
                                        <>
                                          <input 
                                            type="time" 
                                            className="w-full p-1 bg-white rounded-lg border border-gray-100 text-[10px] font-bold text-center shadow-sm focus:ring-1 focus:ring-black outline-none" 
                                            value={schedule.start} 
                                            onChange={e => {
                                              const profHours = { ...(prof.workingHours || {}) };
                                              (profHours as any)[day] = { ...schedule, start: e.target.value };
                                              updateDoc(doc(db, 'profissionais', prof.id), { workingHours: profHours });
                                            }} 
                                          />
                                          <input 
                                            type="time" 
                                            className="w-full p-1 bg-white rounded-lg border border-gray-100 text-[10px] font-bold text-center shadow-sm focus:ring-1 focus:ring-black outline-none" 
                                            value={schedule.end} 
                                            onChange={e => {
                                              const profHours = { ...(prof.workingHours || {}) };
                                              (profHours as any)[day] = { ...schedule, end: e.target.value };
                                              updateDoc(doc(db, 'profissionais', prof.id), { workingHours: profHours });
                                            }} 
                                          />
                                        </>
                                      ) : (
                                        <div className="text-[10px] font-black text-center text-black/60 bg-white/40 rounded-lg py-1 px-0.5 border border-white/50">
                                          {schedule.start}<br/><span className="text-[8px] opacity-30">até</span><br/>{schedule.end}
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="h-10 flex items-center justify-center">
                                      <Lock size={12} className="opacity-20" />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                          {editingProfHoursId === prof.id ? (
                            <div className="bg-green-50 p-2 rounded-xl border border-green-100 text-[9px] text-green-700 font-bold text-center uppercase tracking-tight flex items-center justify-center gap-2">
                              <CheckCircle2 size={12} /> Modo de Edição Ativo - Alterações salvas instantaneamente
                            </div>
                          ) : (
                            <div className="bg-gray-50 p-2 rounded-xl border border-gray-100 text-[9px] text-gray-500 font-bold text-center uppercase tracking-tight">
                              Selecione "Editar Horários" para fazer alterações
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'categories' && (
          <div className="space-y-8 pb-20">
            <div>
              <h2 className="text-3xl font-serif font-bold">Categorias</h2>
              <p className="text-sm opacity-60">Organize seus serviços em grupos (ex: Coloração, Corte, Manicure, etc).</p>
            </div>

            <div className="glass p-8 rounded-3xl space-y-6">
              <h3 className="text-xl font-serif font-bold flex items-center gap-2"><Layers size={20} /> Gerenciar Categorias</h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <form onSubmit={handleAddCategory} className="flex flex-col gap-4">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input type="text" placeholder="Nome da Categoria" className="flex-grow p-3 rounded-xl border bg-white" value={newCategory.title} onChange={e => setNewCategory({...newCategory, title: e.target.value})} />
                    <select 
                      className="p-3 rounded-xl border bg-white text-sm" 
                      value={newCategory.department || ''} 
                      onChange={e => setNewCategory({...newCategory, department: e.target.value as any || undefined})}
                    >
                      <option value="">Seção (Opcional)</option>
                      {activeDepartments.map(dept => (
                        <option key={dept.id} value={dept.id}>{dept.label}</option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" className="px-6 py-3 rounded-xl font-bold shadow-lg flex items-center justify-center gap-2" style={{ backgroundColor: settings.primaryColor, color: getContrastColor(settings.primaryColor) }}>
                    {isEditingCategory ? <Save size={18} /> : <Plus size={18} />} {isEditingCategory ? 'Salvar' : 'Adicionar Categoria'}
                  </button>
                </form>

                <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                  {categories.map((cat, idx) => (
                    <div key={cat.id} className="bg-white/60 backdrop-blur-sm p-3 rounded-xl flex items-center justify-between border border-white/50 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="flex flex-col">
                          <button onClick={() => moveCategory(cat.id, 'up')} disabled={idx === 0} className="p-1 disabled:opacity-20 hover:text-blue-500"><ArrowUp size={14} /></button>
                          <button onClick={() => moveCategory(cat.id, 'down')} disabled={idx === categories.length - 1} className="p-1 disabled:opacity-20 hover:text-blue-500"><ArrowDown size={14} /></button>
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-sm">{cat.title}</span>
                          <span className="text-[8px] opacity-40 uppercase font-black">{getDeptLabel(cat.department)}</span>
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => { setIsEditingCategory(cat); setNewCategory(cat); }} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"><Edit2 size={16} /></button>
                        <button onClick={() => deleteCategory(cat.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 size={16} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
        {activeTab === 'catalog' && (
          <div className="space-y-12 pb-20">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
              <div>
                <h2 className="text-3xl font-serif font-bold">Serviços e Catálogo</h2>
                <p className="text-sm opacity-60">Gerencie todos os seus procedimentos e categorias em um só lugar.</p>
              </div>
            </div>

            {/* Catálogo de Serviços */}
            <div className="space-y-8">
              <h3 className="text-xl font-serif font-bold flex items-center gap-2"><Package size={20} /> Serviços</h3>
              <form onSubmit={handleAddProduct} className="glass p-8 rounded-3xl space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <input type="text" placeholder="Nome do Serviço" className="w-full p-3 rounded-xl border border-gray-300" value={newProduct.title} onChange={e => setNewProduct({...newProduct, title: e.target.value})} />
                    <textarea placeholder="Descrição curta..." className="w-full p-3 rounded-xl border border-gray-300" rows={3} value={newProduct.description || ''} onChange={e => setNewProduct({...newProduct, description: e.target.value})} />
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <select 
                        className="w-full p-3 rounded-xl border border-gray-300 bg-white" 
                        value={newProduct.department || ''} 
                        onChange={e => setNewProduct({...newProduct, department: e.target.value as any})}
                      >
                        <option value="">Seção do Menu...</option>
                        {activeDepartments.map(dept => (
                          <option key={dept.id} value={dept.id}>{dept.label}</option>
                        ))}
                      </select>
                      <select 
                        className="w-full p-3 rounded-xl border border-gray-300 bg-white" 
                        value={newProduct.categoryId} 
                        onChange={e => setNewProduct({...newProduct, categoryId: e.target.value})}
                      >
                        <option value="">Categoria...</option>
                        {categories.filter(cat => !newProduct.department || cat.department === newProduct.department).map(cat => (
                          <option key={cat.id} value={cat.id}>{cat.title}</option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold opacity-40 uppercase ml-2">Preço Base</label>
                        <input 
                          type="text" 
                          placeholder="Preço" 
                          className={cn("w-full p-3 rounded-xl border border-gray-300", newProduct.priceType === 'consult' && "opacity-50 pointer-events-none bg-gray-100")} 
                          value={priceInput} 
                          onChange={e => handlePriceChange(e.target.value)} 
                          disabled={newProduct.priceType === 'consult'}
                        />
                        <div className="flex gap-4 mt-2 px-2">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input 
                              type="checkbox" 
                              checked={newProduct.priceType === 'starting'} 
                              onChange={e => setNewProduct({...newProduct, priceType: e.target.checked ? 'starting' : 'fixed'})}
                            />
                            <span className="text-[10px] font-bold opacity-60 uppercase">A partir de</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input 
                              type="checkbox" 
                              checked={newProduct.priceType === 'consult'} 
                              onChange={e => {
                                const checked = e.target.checked;
                                setNewProduct({...newProduct, priceType: checked ? 'consult' : 'fixed'});
                                if (checked) setPriceInput('0');
                              }}
                            />
                            <span className="text-[10px] font-bold opacity-60 uppercase">A Consultar</span>
                          </label>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold opacity-40 uppercase ml-2">Duração Estimada</label>
                        <div className="flex items-center gap-2">
                          <div className="flex-grow flex items-center bg-white border border-gray-300 rounded-xl overflow-hidden px-3">
                            <input 
                              type="text" 
                              inputMode="numeric"
                              className="w-full p-3 border-none focus:ring-0 text-center" 
                              value={durationHours} 
                              onChange={e => {
                                const val = e.target.value.replace(/\D/g, '');
                                setDurationHours(val);
                              }} 
                            />
                            <span className="text-[10px] font-bold opacity-40">H</span>
                          </div>
                          <div className="flex-grow flex items-center bg-white border border-gray-300 rounded-xl overflow-hidden px-3">
                            <input 
                              type="text" 
                              inputMode="numeric"
                              className="w-full p-3 border-none focus:ring-0 text-center" 
                              value={durationMinutes} 
                              onChange={e => {
                                const val = e.target.value.replace(/\D/g, '');
                                if (val === '' || (parseInt(val) < 60)) {
                                  setDurationMinutes(val);
                                }
                              }} 
                            />
                            <span className="text-[10px] font-bold opacity-40">MIN</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="w-32 h-32 rounded-2xl bg-white border border-gray-200 flex items-center justify-center overflow-hidden shadow-inner shrink-0">
                        {newProduct.image ? <img src={newProduct.image} className="w-full h-full object-cover" /> : <ImageIcon className="text-gray-200" size={48} />}
                      </div>
                      <div className="flex flex-col gap-2">
                        <input type="file" id="prod-img-catalog" accept="image/*" onChange={e => handleFileChange(e, (b64) => setNewProduct({...newProduct, image: b64}))} className="hidden" />
                        <label htmlFor="prod-img-catalog" className="px-6 py-3 bg-white border border-gray-300 rounded-xl text-xs font-bold cursor-pointer hover:bg-gray-50 text-black text-center shadow-sm">Escolher Imagem</label>
                        <p className="text-[9px] opacity-40 px-2 italic">Formatos: JPG, PNG, WEBP</p>
                      </div>
                    </div>



                    <div className="space-y-4 pt-4 border-t border-black/5">
                      <h4 className="text-xs font-bold uppercase opacity-60 flex items-center gap-2">
                        <MessageSquare size={14} /> Instruções Automáticas (WhatsApp)
                      </h4>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold opacity-40 uppercase ml-2">Instruções PRÉ Atendimento</label>
                          <textarea 
                            className="w-full p-3 rounded-xl border border-gray-300 text-xs min-h-[80px]" 
                            placeholder="Ex: Por favor, chegue com o cabelo limpo e seco..."
                            value={newProduct.preInstruction || ''}
                            onChange={e => setNewProduct({...newProduct, preInstruction: e.target.value})}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold opacity-40 uppercase ml-2">Instruções PÓS Atendimento</label>
                          <textarea 
                            className="w-full p-3 rounded-xl border border-gray-300 text-xs min-h-[80px]" 
                            placeholder="Ex: Não lavar o cabelo pelas próximas 48 horas..."
                            value={newProduct.postInstruction || ''}
                            onChange={e => setNewProduct({...newProduct, postInstruction: e.target.value})}
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold opacity-40 uppercase ml-2">Ficha de Anamnese Obrigatória</label>
                        <select 
                          className="w-full p-3 rounded-xl border border-gray-300 text-xs"
                          value={newProduct.anamneseFormId || ''}
                          onChange={e => setNewProduct({...newProduct, anamneseFormId: e.target.value})}
                        >
                          <option value="">Nenhuma ficha vinculada</option>
                          {anamneseForms.map(form => (
                            <option key={form.id} value={form.id}>{form.title} ({form.department?.toUpperCase() || 'TODOS'})</option>
                          ))}
                        </select>
                        <p className="text-[9px] opacity-40 italic px-2">Se selecionado, o cliente deverá preencher as perguntas antes de agendar.</p>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold opacity-40 uppercase ml-2">Prazo de Manutenção (Dias)</label>
                        <input 
                          type="number"
                          className="w-full p-3 rounded-xl border border-gray-300 text-xs"
                          placeholder="Ex: 30"
                          value={newProduct.maintenanceDays || ''}
                          onChange={e => setNewProduct({...newProduct, maintenanceDays: parseInt(e.target.value) || 0})}
                        />
                        <p className="text-[9px] opacity-40 italic px-2">Define após quantos dias o cliente deve retornar para este serviço (usado para lembretes automáticos).</p>
                      </div>

                      <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-2xl border border-gray-200">
                        <input 
                          type="checkbox" 
                          id="active-toggle"
                          className="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          checked={newProduct.isActive !== false}
                          onChange={e => setNewProduct({...newProduct, isActive: e.target.checked})}
                        />
                        <label htmlFor="active-toggle" className="text-sm font-bold cursor-pointer">Serviço Ativo (Visível para Clientes)</label>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="flex gap-4 pt-4">
                  <button type="submit" disabled={isSaving} className="flex-grow sm:flex-none px-12 py-4 rounded-xl font-bold shadow-xl transition-all hover:scale-105 active:scale-95 flex items-center justify-center gap-2" style={{ backgroundColor: settings.primaryColor, color: getContrastColor(settings.primaryColor) }}>
                    {isSaving ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                    {isEditingProduct ? 'Salvar Alterações' : 'Adicionar ao Catálogo'}
                  </button>
                  {isEditingProduct && (
                    <button type="button" onClick={() => { setIsEditingProduct(null); resetProductForm(); }} className="px-8 py-4 rounded-xl bg-white border border-gray-300 font-bold hover:bg-gray-50">Cancelar</button>
                  )}
                </div>
              </form>

              {/* Lista de Produtos Catalogo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {products.filter(p => p.isActive !== false).map(product => (
                  <div key={product.id} className={cn("glass rounded-3xl overflow-hidden flex flex-col border transition-all hover:shadow-lg", product.isActive === false ? "opacity-50 grayscale" : "border-white/40 shadow-md")}>
                    <div className="h-56 relative group">
                      <img src={product.image || DEFAULT_LOGO} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                         <button onClick={() => { 
                          setIsEditingProduct(product); 
                          setNewProduct({...product}); 
                          setPriceInput(product.price ? product.price.toString() : ''); 
                          setDurationHours((Math.floor(product.duration / 60) || '').toString());
                          setDurationMinutes((product.duration % 60 || '').toString());
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }} className="p-3 bg-white rounded-full text-blue-600 shadow-xl hover:scale-110 transition-transform"><Edit2 size={20} /></button>
                        <button onClick={() => deleteProduct(product.id)} className="p-3 bg-white rounded-full text-red-600 shadow-xl hover:scale-110 transition-transform"><Trash2 size={20} /></button>
                      </div>
                      <div className="absolute top-4 left-4 flex gap-2">
                        <button onClick={() => toggleProductStatus(product)} className="p-2 bg-white/90 backdrop-blur-sm rounded-xl shadow-sm text-black transition-all active:scale-90">
                          {product.isActive === false ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                      {product.duration > 0 && (
                        <div className="absolute bottom-4 right-4 bg-black/70 backdrop-blur-md text-white px-3 py-1.5 rounded-xl text-[10px] font-bold flex items-center gap-1">
                          <Clock size={12} /> {Math.floor(product.duration / 60) > 0 ? `${Math.floor(product.duration / 60)}h ` : ''}{product.duration % 60} min
                        </div>
                      )}
                    </div>
                    <div className="p-6">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-bold text-lg leading-tight">{product.title}</h4>
                        <div className="flex gap-1">
                          <button 
                            onClick={() => { 
                              setIsEditingProduct(product); 
                              setNewProduct({...product}); 
                              setPriceInput(product.price ? product.price.toString() : ''); 
                              setDurationHours((Math.floor(product.duration / 60) || '').toString());
                              setDurationMinutes((product.duration % 60 || '').toString());
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }} 
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                            title="Editar"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button 
                            onClick={() => deleteProduct(product.id)} 
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                            title="Excluir"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs opacity-50 line-clamp-2 mb-4 h-8">{product.description}</p>
                      <div className="flex items-center justify-between mt-auto pt-4 border-t border-black/5">
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                            <span className="text-xs opacity-40 font-bold uppercase tracking-widest">{categories.find(c => c.id === product.categoryId)?.title || 'Sem Categoria'}</span>
                            <span className="text-[8px] bg-black/5 px-2 py-1 rounded-full font-black uppercase opacity-60">{getDeptLabel(product.department)}</span>
                          </div>
                          <span className="text-lg font-black" style={{ color: ensureVisibleColor(settings.primaryColor) }}>
                            {product.priceType === 'consult' ? 'A Consultar' : 
                            `${product.priceType === 'starting' ? 'A partir de ' : ''}${currencySymbol} ${product.price.toFixed(2)}`}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        {activeTab === 'sides' && (
          <div className="space-y-8 pb-20">
            <div>
              <h2 className="text-3xl font-serif font-bold">Gestão de Retornos</h2>
              <p className="text-sm opacity-60">Lembretes inteligentes baseados no prazo de manutenção de cada serviço.</p>
            </div>

            <div className="glass p-8 rounded-3xl space-y-6">
              <div className="bg-blue-50 border border-blue-100 p-4 rounded-2xl flex items-center gap-3">
                <Sparkles className="text-blue-600" />
                <p className="text-xs text-blue-700">
                  O sistema identifica atendimentos realizados há aproximadamente 25-30 dias (ou conforme configurado no serviço) para sugerir o contato de manutenção.
                </p>
              </div>

              {retornoItems.length === 0 ? (
                <div className="text-center py-20 bg-white/40 rounded-3xl border-2 border-dashed border-black/5">
                  <History size={40} className="mx-auto mb-4 opacity-20" />
                  <p className="opacity-40 italic">Nenhum retorno sugerido para hoje.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {retornoItems.map((item, idx) => (
                    <div key={idx} className="bg-white/60 p-4 rounded-2xl border border-white/50 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:bg-white transition-all group">
                      <div className="flex items-center gap-4">
                        <div className="h-12 w-12 bg-white rounded-2xl shadow-sm flex items-center justify-center font-bold text-lg" style={{ color: settings.primaryColor }}>
                          {item.customerName[0]}
                        </div>
                        <div>
                          <h4 className="font-bold">{item.customerName}</h4>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] opacity-60 font-bold uppercase tracking-wider">
                            <span className="text-black">{item.procedure}</span>
                            <span>•</span>
                            <span>Atendido em: {item.lastDate.toLocaleDateString('pt-BR')} ({item.daysSince} dias)</span>
                            <span>•</span>
                            <span className="text-red-500">Próxima Manutenção: {item.expiryDate.toLocaleDateString('pt-BR')}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex gap-2 w-full md:w-auto">
                        <button 
                          onClick={() => {
                            const whatsappNumber = item.phone.replace(/\D/g, '');
                            const countryCode = settings.whatsappCountryCode?.replace(/\D/g, '') || '1';
                            const message = `Olá, ${item.customerName.split(' ')[0]}! ✨\n\nAqui é da equipe da ${settings.brandName || 'Easy Beauty'}. Passando para lembrar que seu atendimento de ${item.procedure} completa ${item.maintenanceDays} dias em ${item.expiryDate.toLocaleDateString('pt-BR')}. Vamos agendar seu retorno?`;
                            const url = `https://wa.me/${whatsappNumber.startsWith(countryCode) ? '' : countryCode}${whatsappNumber}?text=${encodeURIComponent(message)}`;
                            window.open(url, '_blank');
                          }}
                          className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-green-500 text-white rounded-xl font-bold hover:bg-green-600 transition-all shadow-md active:scale-95"
                          title="WhatsApp"
                        >
                          <MessageCircle size={18} fill="currentColor" /> WHATSAPP
                        </button>
                        <button 
                          onClick={() => {
                            const number = item.phone.replace(/\D/g, '');
                            const message = `Olá, ${item.customerName.split(' ')[0]}! Da ${settings.brandName || 'Easy Beauty'}. Retorno de ${item.procedure} em ${item.expiryDate.toLocaleDateString('pt-BR')}. Agendamos?`;
                            const isIos = window.navigator.userAgent.match(/iPhone/i);
                            const url = `sms:${number}${isIos ? '&' : '?'}body=${encodeURIComponent(message)}`;
                            window.location.href = url;
                          }}
                          className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-blue-500 text-white rounded-xl font-bold hover:bg-blue-600 transition-all shadow-md active:scale-95"
                          title="SMS"
                        >
                          <MessageSquare size={18} /> SMS
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'anamnese' && (
          <div className="space-y-8 pb-20">
            <div>
              <h2 className="text-3xl font-serif font-bold">Gerenciador de Fichas d'Anamnese</h2>
              <p className="text-sm opacity-60">Crie e gerencie os questionários técnicos para seus atendimentos.</p>
            </div>

            <div className="glass p-8 rounded-3xl space-y-6">
              <div className="flex flex-col gap-6">
                <div className="flex flex-col md:flex-row gap-4 items-end bg-black/5 p-6 rounded-2xl">
                  <div className="flex-grow space-y-1">
                    <label className="text-[10px] font-bold opacity-40 uppercase ml-2">Título da Ficha</label>
                    <input 
                      type="text" 
                      placeholder="Ex: Ficha Técnica Coloração" 
                      className="w-full p-3 rounded-xl border bg-white" 
                      value={newAnamneseForm.title || ''} 
                      onChange={e => setNewAnamneseForm({...newAnamneseForm, title: e.target.value})} 
                    />
                  </div>
                  <div className="w-full md:w-48 space-y-1">
                    <label className="text-[10px] font-bold opacity-40 uppercase ml-2">Departamento</label>
                    <select 
                      className="w-full p-3 rounded-xl border bg-white" 
                      value={newAnamneseForm.department || 'nails'} 
                      onChange={e => setNewAnamneseForm({...newAnamneseForm, department: e.target.value as any})}
                    >
                      <option value="nails">{settings.nailsLabel || 'UNHAS'}</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between items-center px-2">
                    <h3 className="font-bold text-sm uppercase opacity-60">Perguntas da Ficha</h3>
                    <button 
                      onClick={() => {
                        const q: AnamneseQuestion = { id: Date.now().toString(), label: '', type: 'text', required: true };
                        setNewAnamneseForm({
                          ...newAnamneseForm,
                          questions: [...(newAnamneseForm.questions || []), q]
                        });
                      }}
                      className="text-[10px] font-bold bg-black text-white px-3 py-1.5 rounded-lg flex items-center gap-1"
                    >
                      <Plus size={12} /> ADICIONAR PERGUNTA
                    </button>
                  </div>

                  <div className="space-y-3">
                    {newAnamneseForm.questions?.map((q, idx) => (
                      <div key={q.id} className="p-4 bg-white border rounded-2xl shadow-sm flex flex-col gap-3 relative">
                        <button 
                          onClick={() => {
                            setNewAnamneseForm({
                              ...newAnamneseForm,
                              questions: newAnamneseForm.questions?.filter((_, i) => i !== idx)
                            });
                          }}
                          className="absolute top-2 right-2 text-red-500 p-1"
                        >
                          <X size={16} />
                        </button>

                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                          <div className="md:col-span-7 space-y-1">
                            <label className="text-[9px] font-bold opacity-40 uppercase ml-2">Enunciado da Pergunta</label>
                            <input 
                              type="text" 
                              className="w-full p-2 text-sm rounded-lg border bg-gray-50" 
                              placeholder="Ex: Possui alergia a amônia?" 
                              value={q.label}
                              onChange={e => {
                                const qs = [...(newAnamneseForm.questions || [])];
                                qs[idx].label = e.target.value;
                                setNewAnamneseForm({...newAnamneseForm, questions: qs});
                              }}
                            />
                          </div>
                          <div className="md:col-span-3 space-y-1">
                            <label className="text-[9px] font-bold opacity-40 uppercase ml-2">Tipo de Resposta</label>
                            <select 
                              className="w-full p-2 text-sm rounded-lg border bg-gray-50"
                              value={q.type}
                              onChange={e => {
                                const qs = [...(newAnamneseForm.questions || [])];
                                qs[idx].type = e.target.value as any;
                                if (qs[idx].type === 'choice' && !qs[idx].options) qs[idx].options = ['Sim', 'Não'];
                                setNewAnamneseForm({...newAnamneseForm, questions: qs});
                              }}
                            >
                              <option value="text">Texto Livre</option>
                              <option value="choice">Múltipla Escolha</option>
                            </select>
                          </div>
                          <div className="md:col-span-2 flex items-center gap-2 pb-2">
                             <input 
                               type="checkbox" 
                               checked={q.required} 
                               onChange={e => {
                                 const qs = [...(newAnamneseForm.questions || [])];
                                 qs[idx].required = e.target.checked;
                                 setNewAnamneseForm({...newAnamneseForm, questions: qs});
                               }}
                             />
                             <span className="text-[10px] font-bold opacity-60 uppercase">Obrigat.</span>
                          </div>
                        </div>

                        {q.type === 'choice' && (
                          <div className="bg-black/5 p-3 rounded-xl space-y-2">
                            <label className="text-[9px] font-bold opacity-40 uppercase block">Opções (separe com vírgula)</label>
                            <input 
                               type="text" 
                               className="w-full p-2 text-xs rounded-lg border bg-white" 
                               placeholder="Ex: Sim, Não, Às vezes" 
                               value={q.options?.join(', ') || ''}
                               onChange={e => {
                                 const qs = [...(newAnamneseForm.questions || [])];
                                 qs[idx].options = e.target.value.split(',').map(s => s.trim());
                                 setNewAnamneseForm({...newAnamneseForm, questions: qs});
                               }}
                             />
                          </div>
                        )}
                      </div>
                    ))}
                    {(!newAnamneseForm.questions || newAnamneseForm.questions.length === 0) && (
                      <div className="py-8 text-center bg-white/50 border-2 border-dashed rounded-3xl opacity-40 text-xs">
                        Adicione perguntas clicando no botão acima.
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-4 border-t flex gap-3">
                  <button 
                    onClick={async () => {
                      if (!newAnamneseForm.title || !newAnamneseForm.questions?.length) {
                        toast.error('Preencha o título e adicione perguntas.');
                        return;
                      }
                      try {
                        if (isEditingAnamnese) {
                          await updateDoc(doc(db, 'anamnese_forms', isEditingAnamnese.id), newAnamneseForm);
                          setIsEditingAnamnese(null);
                          toast.success('Ficha atualizada!');
                        } else {
                          await addDoc(collection(db, 'anamnese_forms'), newAnamneseForm);
                          toast.success('Ficha criada!');
                        }
                        setNewAnamneseForm({ title: '', questions: [] });
                      } catch (err) {
                        toast.error('Erro ao salvar ficha.');
                      }
                    }}
                    className="flex-grow py-4 rounded-xl text-white font-bold shadow-lg"
                    style={{ backgroundColor: settings.primaryColor }}
                  >
                    {isEditingAnamnese ? 'SALVAR ALTERAÇÕES' : 'CRIAR FORMULÁRIO'}
                  </button>
                  {isEditingAnamnese && (
                    <button 
                      onClick={() => { setIsEditingAnamnese(null); setNewAnamneseForm({ title: '', questions: [] }); }} 
                      className="px-8 py-4 bg-white border border-gray-300 rounded-xl font-bold"
                    >
                      CANCELAR
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-8 border-t">
                {anamneseForms.map(form => (
                  <div key={form.id} className="p-5 glass rounded-2xl border border-white/50 shadow-sm flex flex-col gap-3 group hover:bg-white transition-all">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-lg">{form.title}</h4>
                        <div className="flex gap-2">
                           <span className="text-[9px] bg-black/5 px-2 py-0.5 rounded-full font-black uppercase opacity-60">
                             {form.department || 'TODOS DEPTOS'}
                           </span>
                           <span className="text-[9px] bg-black/5 px-2 py-0.5 rounded-full font-black uppercase opacity-60">
                             {form.questions.length} PERGUNTAS
                           </span>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => { setIsEditingAnamnese(form); setNewAnamneseForm(form); window.scrollTo({ top: 0, behavior: 'smooth' }); }} 
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button 
                          onClick={async () => {
                            if (confirm('Excluir esta ficha permanentemente?')) {
                              await deleteDoc(doc(db, 'anamnese_forms', form.id));
                              toast.success('Ficha excluída.');
                            }
                          }} 
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                {anamneseForms.length === 0 && (
                  <div className="col-span-full py-16 text-center opacity-30 italic">Nenhum formulário criado.</div>
                )}
              </div>
            </div>
          </div>
        )}
        {activeTab === 'customers' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <h2 className="text-3xl font-serif font-bold">Minhas Clientes</h2>
              <button 
                onClick={() => setShowBirthdaysOnly(!showBirthdaysOnly)} 
                className={cn(
                  "px-4 py-2 rounded-xl font-bold text-sm w-full sm:w-auto flex items-center justify-center gap-2", 
                  showBirthdaysOnly ? "bg-pink-500 text-white" : "bg-white border text-black"
                )}
              >
                <Cake size={16} /> Aniversariantes
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-grow relative">
                <input 
                  type="text" 
                  placeholder="Buscar cliente por nome ou celular..." 
                  className="w-full p-3 pl-10 rounded-xl border bg-white" 
                  value={customerSearch} 
                  onChange={e => setCustomerSearch(e.target.value)} 
                />
                <Users size={18} className="absolute left-3 top-3.5 opacity-30" />
              </div>
            </div>

            <div className="space-y-2">
              {uniqueCustomers.filter(c => {
                const matchesSearch = c.name.toLowerCase().includes(customerSearch.toLowerCase()) || (c.phone && c.phone.includes(customerSearch));
                const matchesBirthday = showBirthdaysOnly ? isBirthdayThisWeek(c.birthday, c.orderLanguage) : true;
                return matchesSearch && matchesBirthday;
              }).map((customer, idx) => {
                const customerId = customer.phone || customer.email || customer.name;
                const isExpanded = expandedCustomers.includes(customerId);
                const waNumber = customer.phone.replace(/\D/g, '');
                
                return (
                  <div 
                    key={idx} 
                    className="glass rounded-2xl overflow-hidden border border-white/20 transition-all hover:bg-white/50 shadow-sm"
                  >
                    <div 
                      className="p-4 flex items-center justify-between cursor-pointer"
                      onClick={() => setExpandedCustomers(prev => isExpanded ? prev.filter(id => id !== customerId) : [...prev, customerId])}
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-black/5 flex items-center justify-center text-lg font-bold border border-black/5">
                          {customer.name.charAt(0)}
                        </div>
                        <div>
                          <h3 className="font-bold text-base">{customer.name}</h3>
                          <div className="flex items-center gap-2">
                            <p className="text-xs opacity-60">{customer.phone}</p>
                            <div className="flex gap-2">
                              <a 
                                href={`https://wa.me/${waNumber}`} 
                                target="_blank" 
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-green-600 hover:scale-110 transition-transform"
                                title="WhatsApp"
                              >
                                <MessageCircle size={14} fill="currentColor" className="text-white bg-green-500 rounded-full p-0.5" />
                              </a>
                              <a 
                                href={`sms:${waNumber}`} 
                                onClick={(e) => e.stopPropagation()}
                                className="text-blue-600 hover:scale-110 transition-transform"
                                title="SMS"
                              >
                                <MessageSquare size={14} className="text-blue-600" />
                              </a>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        <div className="hidden sm:block text-[10px] bg-black/5 px-2 py-1 rounded-full font-bold opacity-60">
                          {customer.totalOrders} AGENDAMENTOS
                        </div>
                        {isExpanded ? <ChevronUp size={18} className="opacity-40" /> : <ChevronDown size={18} className="opacity-40" />}
                      </div>
                    </div>
                    
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div 
                          initial={{ height: 0, opacity: 0 }} 
                          animate={{ height: 'auto', opacity: 1 }} 
                          exit={{ height: 0, opacity: 0 }}
                          className="px-4 pb-4 border-t border-black/5 pt-4 space-y-4"
                        >
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            <div className="space-y-1">
                              <p className="font-bold opacity-40 uppercase text-[10px]">E-mail</p>
                              <p>{customer.email || 'Não informado'}</p>
                            </div>
                            <div className="space-y-1">
                              <p className="font-bold opacity-40 uppercase text-[10px]">Instagram</p>
                              <p>{customer.instagram ? `@${customer.instagram}` : 'Não informado'}</p>
                            </div>
                            <div className="space-y-1">
                              <p className="font-bold opacity-40 uppercase text-[10px]">Aniversário</p>
                              <p className="flex items-center gap-1 text-pink-600 font-bold">
                                <Cake size={12} /> {customer.birthday || 'Não informado'}
                              </p>
                            </div>
                            <div className="space-y-1">
                              <p className="font-bold opacity-40 uppercase text-[10px]">Endereço</p>
                              <p>{customer.address || 'Não informado'}</p>
                            </div>
                          </div>

                          <div className="space-y-3 pt-2">
                             <p className="font-bold opacity-40 uppercase text-[10px]">Histórico de Atendimentos</p>
                             <div className="space-y-2">
                               {orders
                                 .filter(o => (o.phone || o.email || o.customerName).toLowerCase() === (customer.phone || customer.email || customer.name).toLowerCase())
                                 .sort((a, b) => {
                                   const dateA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
                                   const dateB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
                                   return dateB - dateA;
                                 })
                                 .map(o => (
                                   <div key={o.id} className="bg-white/50 p-3 rounded-xl border border-black/5 text-[10px]">
                                     <div className="flex justify-between items-start mb-2">
                                       <span className="font-bold opacity-60 uppercase">{o.appointmentDate} às {o.appointmentTime}</span>
                                       <span className={cn("px-2 py-0.5 rounded-full font-bold", o.status === 'completed' ? "bg-green-100 text-green-700" : "bg-orange-100 text-orange-700")}>
                                         {o.status === 'completed' ? 'FINALIZADO' : 'PENDENTE'}
                                       </span>
                                     </div>
                                     <div className="space-y-1">
                                       {o.items.map((item, idx) => (
                                         <div key={idx} className="flex flex-wrap items-center gap-1">
                                           <span className="font-bold">{item.title}</span>
                                           {item.professionalName && (
                                             <span className="bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-black uppercase ring-1 ring-blue-100">
                                               Profissional: {item.professionalName || professionals.find(p => p.id === item.professionalId)?.name}
                                             </span>
                                           )}
                                         </div>
                                       ))}
                                     </div>
                                   </div>
                                 ))}
                             </div>
                           </div>
                          
                          <div className="flex gap-2 justify-end pt-2">
                            <button 
                              onClick={() => { 
                                const record = customerRecords.find(r => r.phone === customer.phone);
                                setIsEditingCustomer(customer); 
                                setEditCustomerForm({...customer, notes: record?.notes || ''}); 
                              }} 
                              className="px-4 py-2 bg-blue-50 text-blue-600 rounded-xl text-[10px] font-bold flex items-center gap-2 hover:bg-blue-100 transition-colors"
                            >
                              <Edit2 size={14} /> EDITAR
                            </button>
                            <button 
                              onClick={() => { setConfirmModal({ isOpen: true, title: 'Excluir Cliente', message: `Deseja excluir ${customer.name} e seu histórico?`, onConfirm: () => deleteCustomer(customer) }); }} 
                              className="px-4 py-2 bg-red-50 text-red-600 rounded-xl text-[10px] font-bold flex items-center gap-2 hover:bg-red-100 transition-colors"
                            >
                              <Trash2 size={14} /> EXCLUIR
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
              {uniqueCustomers.length === 0 && <p className="text-center opacity-40 italic py-10">Nenhuma cliente cadastrada ainda.</p>}
            </div>
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="space-y-8">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
              <h2 className="text-3xl font-serif font-bold">Agenda Unificada</h2>
              <div className="flex flex-wrap gap-4 items-center">
                <div className="flex bg-white rounded-xl border p-1 overflow-x-auto gap-1 shadow-sm font-sans">
                  <button 
                    onClick={() => setOrderProfessionalFilter('all')}
                    className={cn(
                      "px-3 py-1 rounded-lg text-[10px] font-black uppercase transition-all whitespace-nowrap",
                      orderProfessionalFilter === 'all' ? "bg-black text-white shadow-md" : "hover:bg-gray-100 text-black/60"
                    )}
                  >
                    Equipe Toda
                  </button>
                  {professionals.map(prof => (
                    <button 
                      key={prof.id} 
                      onClick={() => setOrderProfessionalFilter(prof.id)}
                      className={cn(
                        "px-3 py-1 rounded-lg text-[10px] font-black uppercase transition-all whitespace-nowrap",
                        orderProfessionalFilter === prof.id ? "bg-black text-white shadow-md" : "hover:bg-gray-100 text-black/60"
                      )}
                    >
                      {prof.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {!reminderMode && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-4xl">
                  <button 
                    onClick={() => setReminderMode('today')}
                    className="glass p-6 rounded-2xl flex items-center justify-between hover:scale-[1.02] transition-all border-l-4 group"
                    style={{ borderLeftColor: settings.primaryColor }}
                  >
                    <div className="flex items-center gap-4">
                      <div className="p-4 rounded-2xl transition-colors bg-white/50 border shadow-sm group-hover:bg-white" style={{ color: settings.primaryColor }}>
                        <MessageCircle size={24} />
                      </div>
                      <div className="text-left">
                        <span className="font-bold block text-lg">Lembretes de Hoje</span>
                        <span className="text-[10px] opacity-40 uppercase font-extrabold tracking-widest">Confirmar Clientes de hoje</span>
                      </div>
                    </div>
                    <ChevronRight size={20} className="opacity-20 group-hover:opacity-40 transition-opacity" />
                  </button>

                  <button 
                    onClick={() => setReminderMode('48h')}
                    className="glass p-6 rounded-2xl flex items-center justify-between hover:scale-[1.02] transition-all border-l-4 group"
                    style={{ borderLeftColor: settings.primaryColor }}
                  >
                    <div className="flex items-center gap-4">
                      <div className="p-4 rounded-2xl transition-colors bg-white/50 border shadow-sm group-hover:bg-white" style={{ color: settings.primaryColor }}>
                        <Calendar size={24} />
                      </div>
                      <div className="text-left">
                        <span className="font-bold block text-lg">Lembrete 48h</span>
                        <span className="text-[10px] opacity-40 uppercase font-extrabold tracking-widest">Confirmar agenda futura</span>
                      </div>
                    </div>
                    <ChevronRight size={20} className="opacity-20 group-hover:opacity-40 transition-opacity" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div className="flex justify-end gap-2 text-xs font-bold uppercase opacity-40 mb-2">
                    <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-orange-500"></div> Pendente</span>
                    <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-green-500"></div> Finalizado</span>
                  </div>
                  {filteredOrders.filter(o => 
                    orderDeptFilter === 'all' || 
                    o.items.some(i => i.department === orderDeptFilter)
                  ).map(order => (
                    <div key={order.id} className="glass p-6 rounded-2xl space-y-4 border border-white/20">
                      <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-serif font-bold text-lg">{order.customerName}</span>
                            <span className={cn(
                              "text-[10px] uppercase px-2 py-0.5 rounded-full font-bold",
                              order.status === 'completed' ? "bg-green-100 text-green-700" : "bg-orange-100 text-orange-700"
                            )}>
                              {order.status === 'completed' ? 'Finalizado' : 'Pendente'}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs opacity-60">
                            <span className="flex items-center gap-1 font-bold text-black"><Calendar size={12} /> {order.appointmentDate} às {order.appointmentTime}</span>
                            <span className="flex items-center gap-1"><MessageCircle size={12} /> {order.phone}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {order.status === 'pending' && (
                            <>
                              <button onClick={() => setIsAttendingOrder(order)} className="p-2 bg-green-500 text-white rounded-xl hover:bg-green-600 shadow-md">
                                <CheckCircle2 size={18} />
                              </button>
                              <button onClick={() => { setIsEditingOrder(order); setEditOrderForm({...order}); }} className="p-2 bg-white/50 rounded-xl hover:bg-white text-blue-600" title="Editar Agendamento">
                                <Edit2 size={18} />
                              </button>
                            </>
                          )}
                          <button onClick={() => toggleOrder(order.id)} className="p-2 bg-white/50 rounded-xl hover:bg-white transition-all">
                            {expandedOrders.includes(order.id) ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                          </button>
                          <button onClick={() => printOrder(order)} className="p-2 bg-white/50 rounded-xl hover:bg-white">
                            <Printer size={18} />
                          </button>
                          <button onClick={() => deleteOrder(order.id)} className="p-2 bg-red-50 text-red-600 rounded-xl hover:bg-red-100">
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>

                      <AnimatePresence>
                        {expandedOrders.includes(order.id) && (
                          <motion.div 
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden space-y-4"
                          >
                            <div className="border-t border-black/5 pt-4">
                              <h4 className="text-[10px] font-bold opacity-40 uppercase mb-2">Serviços e Profissionais</h4>
                              <div className="space-y-2">
                                {order.items.map((item, idx) => (
                                  <div key={idx} className="flex justify-between items-center bg-white/30 p-3 rounded-xl border border-white/40">
                                    <div className="flex flex-col">
                                      <div className="flex items-center gap-2">
                                        <span className="text-sm font-bold">{item.title}</span>
                                        {item.professionalName && (
                                          <span className="text-[10px] bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-black uppercase">
                                            {item.professionalName}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                    <span className="font-bold text-sm">{currencySymbol} {item.price.toFixed(2)}</span>
                                  </div>
                                ))}
                              </div>
                              <div className="flex justify-between items-center mt-4 pt-4 border-t border-black/5">
                                <span className="font-bold text-lg">Total</span>
                                <span className="font-serif font-bold text-xl">{currencySymbol} {order.total.toFixed(2)}</span>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  ))}
                  {filteredOrders.length === 0 && (
                    <div className="py-20 text-center opacity-40 italic">Nenhum agendamento encontrado.</div>
                  )}
                </div>
              </div>
            )}

            {reminderMode && (
              <div className="space-y-6">
                <div className="flex items-center justify-between bg-white/40 p-4 rounded-2xl border border-white/20">
                  <h3 className="text-xl font-bold font-serif flex items-center gap-2">
                    {reminderMode === 'today' ? <MessageCircle size={20} className="text-blue-500" /> : <Calendar size={20} className="text-purple-500" />}
                    {reminderMode === 'today' ? 'Lembretes para Hoje' : 'Lembretes para 48h'}
                  </h3>
                  <button onClick={() => setReminderMode(null)} className="flex items-center gap-2 text-xs font-bold bg-white text-black px-4 py-2 rounded-xl shadow-sm hover:shadow-md transition-all border">
                    <ArrowLeft size={16} /> VOLTAR
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {reminderOrders.map(order => (
                    <div key={order.id} className="glass p-6 rounded-3xl flex flex-col justify-between border-2 border-white/50 shadow-lg">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h4 className="font-bold text-xl">{order.customerName}</h4>
                          <p className="text-xs opacity-50 font-mono">{order.phone}</p>
                        </div>
                        <div className="px-3 py-1 bg-white/50 rounded-lg text-[10px] font-black uppercase border border-white/40">
                          {order.appointmentTime}
                        </div>
                      </div>
                      <div className="flex gap-3">
                        <a href={`https://wa.me/${order.phone.replace(/\D/g, '')}?text=${encodeURIComponent(getReminderMessage(order, reminderMode))}`} target="_blank" rel="noreferrer" className="flex-1 px-6 py-4 bg-green-500 text-white rounded-2xl text-sm font-black flex items-center justify-center gap-2">
                          <MessageCircle size={18} fill="currentColor" /> WHATSAPP
                        </a>
                      </div>
                    </div>
                  ))}
                  {reminderOrders.length === 0 && <div className="py-20 text-center opacity-40 col-span-full">Nenhum cliente para lembrar neste período.</div>}
                </div>
              </div>
            )}

            {!reminderMode && orderProfessionalFilter !== 'all' && (
              <div className="space-y-6">
                <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white/40 p-4 rounded-3xl border border-white/20 shadow-sm backdrop-blur-md">
                  <div className="flex items-center gap-4">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-black uppercase tracking-widest opacity-40">Período Selecionado</span>
                      <h3 className="text-xl font-serif font-bold">
                        {calendarWeek[0].toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })} - {calendarWeek[6].toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 bg-white/50 rounded-2xl p-1 border border-white/40">
                      <button onClick={() => { const d = new Date(calendarDate); d.setDate(d.getDate() - 7); setCalendarDate(d); }} className="p-2 hover:bg-white rounded-xl transition-all"><ChevronLeft size={18} /></button>
                      <button onClick={() => setCalendarDate(new Date())} className="px-4 py-1.5 text-[10px] uppercase font-black hover:bg-white rounded-xl">Hoje</button>
                      <button onClick={() => { const d = new Date(calendarDate); d.setDate(d.getDate() + 7); setCalendarDate(d); }} className="p-2 hover:bg-white rounded-xl transition-all"><ChevronRight size={18} /></button>
                    </div>
                  </div>
                </div>

                <div className="glass rounded-[2rem] border border-white/40 shadow-2xl overflow-hidden font-sans backdrop-blur-xl">
                  <div className="grid grid-cols-[80px_repeat(7,1fr)] bg-white/70 border-b border-black/5 divide-x divide-black/5">
                    <div className="p-4 flex items-center justify-center"><Clock size={16} className="opacity-20" /></div>
                    {calendarWeek.map((date, i) => (
                      <div key={i} className={cn("p-5 text-center transition-colors", date.toDateString() === new Date().toDateString() ? "bg-black/5" : "")}>
                        <span className="block text-[10px] font-black uppercase opacity-40 tracking-widest mb-1">{date.toLocaleDateString('pt-BR', { weekday: 'short' })}</span>
                        <span className={cn("text-2xl font-serif font-bold transition-colors", date.toDateString() === new Date().toDateString() ? "text-slate-900" : "")} style={{ color: date.toDateString() === new Date().toDateString() ? "inherit" : (settings.primaryColor || '#865d39') }}>{date.getDate()}</span>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-[80px_repeat(7,1fr)] max-h-[700px] overflow-y-auto custom-scrollbar relative divide-x divide-black/[0.03]">
                    {Array.from({ length: 25 }, (_, i) => {
                      const hour = Math.floor(i / 2) + 8;
                      const minutes = (i % 2) * 30;
                      const timeStr = `${hour.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
                      return (
                        <React.Fragment key={timeStr}>
                          <div className="p-4 text-[10px] font-black text-right border-b border-black/[0.05] flex items-center justify-end bg-white/40" style={{ color: settings.primaryColor || '#865d39' }}>{timeStr}</div>
                          {calendarWeek.map((date, dayIdx) => {
                            const dateStr = date.toLocaleDateString('pt-BR');
                            const dayOrders = orders.filter(o => o.appointmentDate === dateStr && o.items.some(it => it.professionalId === orderProfessionalFilter && it.appointmentTime === timeStr));
                            return (
                              <div key={`${dayIdx}-${timeStr}`} className="border-b border-black/[0.05] min-h-[50px] relative">
                                {dayOrders.map(order => {
                                  const item = order.items.find(it => it.professionalId === orderProfessionalFilter && it.appointmentTime === timeStr);
                                  if (!item) return null;
                                  const heightRows = Math.max(1, (item.duration || 60) / 30);
                                  return (
                                    <div 
                                      key={order.id} 
                                      onClick={() => order.status === 'pending' ? setIsAttendingOrder(order) : toggleOrder(order.id)}
                                      className={cn(
                                        "absolute inset-x-1 top-1 rounded-xl p-2 z-10 cursor-pointer shadow-sm transition-all border block overflow-hidden group",
                                        order.status === 'completed' 
                                          ? "bg-gray-50 text-black/60 border-gray-200" 
                                          : "bg-white text-black border-gray-100 hover:shadow-md"
                                      )}
                                      style={{ 
                                        height: `calc(${heightRows * 100}% - 8px)`,
                                        borderLeft: `4px solid ${order.status === 'completed' ? '#000' : (settings.primaryColor || '#865d39')}`
                                      }}
                                    >
                                      <div className={cn(
                                        "text-[8px] font-black uppercase truncate mb-0.5",
                                        order.status === 'completed' ? "opacity-30" : "opacity-40"
                                      )}>{item.title}</div>
                                      <div className={cn(
                                        "text-[10px] font-bold leading-tight",
                                        order.status === 'completed' ? "opacity-50" : "opacity-100"
                                      )}>{order.customerName}</div>
                                      {order.status === 'completed' && <CheckCircle2 size={12} className="absolute bottom-1 right-1 opacity-20" />}
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {isEditingCustomer && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="glass p-8 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-6">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-black text-white">
                    <User size={20} />
                  </div>
                  <h3 className="text-xl font-bold">Perfil da Cliente</h3>
                </div>
                <button onClick={() => setIsEditingCustomer(null)} className="p-2 hover:bg-black/5 rounded-full"><X size={20} /></button>
              </div>

              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-black/5 flex items-center justify-center text-2xl font-bold">
                    {editCustomerForm.name?.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold">{editCustomerForm.name}</h3>
                    <p className="opacity-60">{editCustomerForm.phone}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase opacity-40">Name</label>
                    <input type="text" className="w-full p-3 rounded-xl border" value={editCustomerForm.name} onChange={e => setEditCustomerForm({...editCustomerForm, name: e.target.value})} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase opacity-40">WhatsApp (Ex: (999) 999-9999)</label>
                    <input 
                      type="text" 
                      className="w-full p-3 rounded-xl border" 
                      placeholder="(999) 999-9999"
                      value={editCustomerForm.phone} 
                      onChange={e => {
                        let val = e.target.value.replace(/\D/g, '');
                        if (val.length > 10) val = val.slice(0, 10);
                        if (val.length > 6) val = `(${val.slice(0, 3)}) ${val.slice(3, 6)}-${val.slice(6)}`;
                        else if (val.length > 3) val = `(${val.slice(0, 3)}) ${val.slice(3)}`;
                        setEditCustomerForm({...editCustomerForm, phone: val});
                      }} 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase opacity-40">Instagram</label>
                    <input type="text" className="w-full p-3 rounded-xl border" value={editCustomerForm.instagram || ''} onChange={e => setEditCustomerForm({...editCustomerForm, instagram: e.target.value})} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase opacity-40">Birthday</label>
                    <input type="text" className="w-full p-3 rounded-xl border" value={editCustomerForm.birthday} onChange={e => setEditCustomerForm({...editCustomerForm, birthday: e.target.value})} />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[10px] font-bold uppercase opacity-40">Email</label>
                    <input type="text" className="w-full p-3 rounded-xl border" value={editCustomerForm.email || ''} onChange={e => setEditCustomerForm({...editCustomerForm, email: e.target.value})} />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[10px] font-bold uppercase opacity-40">Address</label>
                    <textarea className="w-full p-3 rounded-xl border" rows={2} value={editCustomerForm.address || ''} onChange={e => setEditCustomerForm({...editCustomerForm, address: e.target.value})} />
                  </div>
                </div>

                 <div className="space-y-4 pt-4 border-t">
                   <h4 className="font-bold flex items-center gap-2">
                     <MessageSquare size={18} /> Anotações Gerais da Cliente
                   </h4>
                   <div className="space-y-2">
                     <textarea 
                       className="w-full p-4 rounded-2xl border bg-white shadow-sm focus:ring-2 focus:ring-black/5" 
                       rows={10} 
                       placeholder="Espaço para anotações detalhadas sobre o histórico da cliente, preferências, fichas de anamnese preenchidas e observações gerais..."
                       value={editCustomerForm.notes || ''}
                       onChange={e => setEditCustomerForm({...editCustomerForm, notes: e.target.value})}
                     />
                   </div>
                 </div>

                <div className="space-y-4 pt-4 border-t">
                  <h4 className="font-bold border-b pb-2 flex items-center gap-2">
                    <History size={18} /> Histórico de Agendamentos
                  </h4>
                  
                  <div className="space-y-3">
                    {orders
                      .filter(o => o.phone === editCustomerForm.phone || o.customerName === editCustomerForm.name)
                      .sort((a, b) => {
                        const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(0);
                        const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(0);
                        return dateB - dateA;
                      })
                      .map((order, idx) => (
                        <div key={idx} className="p-4 bg-white/50 rounded-2xl border border-white/20 space-y-2">
                          <div className="flex justify-between items-start">
                            <div className="text-xs font-bold opacity-40 uppercase">
                              {order.appointmentDate || order.pickupDate} {order.appointmentTime}
                            </div>
                            <div className={cn(
                              "text-[10px] px-2 py-0.5 rounded-full font-bold uppercase",
                              order.status === 'completed' ? "bg-green-100 text-green-600" : "bg-yellow-100 text-yellow-600"
                            )}>
                              {order.status === 'completed' ? 'Finalizado' : 'Pendente'}
                            </div>
                          </div>
                          <div className="space-y-1">
                            {order.items.map((item, i) => (
                              <div key={i} className="text-sm flex justify-between">
                                <span>{item.quantity}x {item.title}</span>
                                <span className="opacity-60">{currencySymbol} {(item.price * item.quantity).toFixed(2)}</span>
                              </div>
                            ))}
                          </div>
                          <div className="pt-2 border-t flex justify-between items-end">
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold opacity-40 uppercase block">Total</span>
                              <span className="font-bold">{currencySymbol} {order.total.toFixed(2)}</span>
                            </div>
                            <div className="flex gap-2 items-center">
                              {order.paymentMethod && (
                                <div className="text-right space-y-1">
                                  <span className="text-[10px] font-bold opacity-40 uppercase block">Método</span>
                                  <span className="text-xs font-medium opacity-80">{order.paymentMethod}</span>
                                </div>
                              )}
                              <button 
                                onClick={() => {
                                  const note = prompt('Editar notas deste atendimento:', order.formulaNotes || '');
                                  if (note !== null) {
                                    updateDoc(doc(db, 'pedidos', order.id), { formulaNotes: note });
                                    toast.success('Notas atualizadas!');
                                  }
                                }}
                                className="p-1 hover:bg-black/5 rounded"
                                title="Editar Notas"
                              >
                                <Edit2 size={12} />
                              </button>
                            </div>
                          </div>
                          {order.formulaNotes && (
                            <div className="p-2 bg-black/5 rounded-lg border border-black/5 text-[10px] opacity-70">
                              <span className="font-bold uppercase block mb-1">Notas de Atendimento:</span>
                              {order.formulaNotes}
                            </div>
                          )}
                        </div>
                      ))}
                    {orders.filter(o => o.phone === editCustomerForm.phone || o.customerName === editCustomerForm.name).length === 0 && (
                      <p className="text-xs opacity-40 italic text-center py-4">Nenhum agendamento encontrado.</p>
                    )}
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
                  <button onClick={updateCustomer} className="flex-1 py-4 rounded-xl font-bold text-lg" style={{ backgroundColor: settings.primaryColor, color: getContrastColor(settings.primaryColor) }}>Save Changes</button>
                  <button onClick={() => setIsEditingCustomer(null)} className="flex-1 py-4 rounded-xl bg-gray-100 font-bold text-lg">Close</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {isEditingOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="glass p-8 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-6">
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold">Edit Order</h3>
                <button onClick={() => setIsEditingOrder(null)} className="p-2 hover:bg-black/5 rounded-full"><X size={20} /></button>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase opacity-40">Customer Name</label>
                  <input type="text" className="w-full p-3 rounded-xl border" value={editOrderForm.customerName} onChange={e => setEditOrderForm({...editOrderForm, customerName: e.target.value})} />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase opacity-40">WhatsApp</label>
                  <input type="text" className="w-full p-3 rounded-xl border" value={editOrderForm.phone} onChange={e => setEditOrderForm({...editOrderForm, phone: e.target.value})} />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase opacity-40">Date</label>
                  <input type="date" className="w-full p-3 rounded-xl border" value={editOrderForm.appointmentDate || editOrderForm.pickupDate} onChange={e => setEditOrderForm({...editOrderForm, appointmentDate: e.target.value, pickupDate: e.target.value})} />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase opacity-40">Time</label>
                  <input type="text" className="w-full p-3 rounded-xl border" value={editOrderForm.appointmentTime} onChange={e => setEditOrderForm({...editOrderForm, appointmentTime: e.target.value})} />
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-bold border-b pb-2">Services</h4>
                {editOrderForm.items?.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center p-3 bg-white/50 rounded-xl border">
                    <div className="flex-1 space-y-1">
                      <div className="font-bold">{item.title}</div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase font-bold opacity-40 tracking-widest">Price:</span>
                        <div className="flex items-center gap-1">
                          <span className="text-xs opacity-60">{currencySymbol}</span>
                          <input 
                            type="text" 
                            inputMode="decimal"
                            className="w-20 p-1 border rounded text-xs font-bold outline-none focus:ring-1 ring-black"
                            value={item.price}
                            onChange={(e) => {
                              const val = e.target.value.replace(',', '.');
                              if (val === '' || !isNaN(Number(val))) {
                                const newItems = [...(editOrderForm.items || [])];
                                newItems[idx].price = val === '' ? 0 : parseFloat(val);
                                const newTotal = newItems.reduce((acc, i) => acc + (i.price * i.quantity), 0);
                                setEditOrderForm({ ...editOrderForm, items: newItems, total: newTotal });
                              }
                            }}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase font-bold opacity-40 tracking-widest">Duration (min):</span>
                        <input 
                          type="number"
                          className="w-20 p-1 border rounded text-xs font-bold outline-none focus:ring-1 ring-black"
                          value={item.duration || 0}
                          onChange={(e) => {
                            const val = parseInt(e.target.value);
                            const newItems = [...(editOrderForm.items || [])];
                            newItems[idx].duration = isNaN(val) ? 0 : val;
                            setEditOrderForm({ ...editOrderForm, items: newItems });
                          }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={() => {
                        const newItems = [...(editOrderForm.items || [])];
                        if (newItems[idx].quantity > 1) {
                          newItems[idx].quantity--;
                        } else {
                          newItems.splice(idx, 1);
                        }
                        const newTotal = newItems.reduce((acc, i) => acc + (i.price * i.quantity), 0);
                        setEditOrderForm({ ...editOrderForm, items: newItems, total: newTotal });
                      }} className="w-8 h-8 rounded-full border flex items-center justify-center">-</button>
                      <span className="font-bold">{item.quantity}</span>
                      <button type="button" onClick={() => {
                        const newItems = [...(editOrderForm.items || [])];
                        newItems[idx].quantity++;
                        const newTotal = newItems.reduce((acc, i) => acc + (i.price * i.quantity), 0);
                        setEditOrderForm({ ...editOrderForm, items: newItems, total: newTotal });
                      }} className="w-8 h-8 rounded-full border flex items-center justify-center">+</button>
                    </div>
                  </div>
                ))}
                
                <div className="flex gap-2">
                  <select 
                    className="flex-1 p-3 rounded-xl border bg-white"
                    onChange={(e) => {
                      const prod = products.find(p => p.id === e.target.value);
                      if (prod) {
                        const newItems = [...(editOrderForm.items || [])];
                        newItems.push({
                          productId: prod.id,
                          title: prod.title,
                          price: prod.price,
                          quantity: 1
                        });
                        const newTotal = newItems.reduce((acc, i) => acc + (i.price * i.quantity), 0);
                        setEditOrderForm({ ...editOrderForm, items: newItems, total: newTotal });
                        e.target.value = '';
                      }
                    }}
                  >
                    <option value="">+ Add Service</option>
                    {products.map(p => <option key={p.id} value={p.id}>{p.title} ({currencySymbol} {p.price.toFixed(2)})</option>)}
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t">
                <div className="flex justify-between items-center text-xl font-bold">
                  <span>Final Total</span>
                  <span>{currencySymbol} {editOrderForm.total?.toFixed(2)}</span>
                </div>
              </div>

              <div className="flex gap-3">
                <button onClick={handleEditOrder} className="flex-1 py-4 rounded-xl font-bold text-lg" style={{ backgroundColor: settings.primaryColor, color: getContrastColor(settings.primaryColor) }}>Save Changes</button>
                <button onClick={() => setIsEditingOrder(null)} className="flex-1 py-4 rounded-xl bg-gray-100 font-bold text-lg">Cancel</button>
              </div>
            </div>
          </div>
        )}

        {confirmModal.isOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="glass p-8 rounded-3xl w-full max-w-sm shadow-2xl text-center space-y-6">
              <h3 className="text-xl font-bold">{confirmModal.title}</h3>
              <p className="opacity-60">{confirmModal.message}</p>
              <div className="flex gap-3">
                <button onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))} className="flex-1 py-3 rounded-xl bg-gray-100 font-bold">Cancel</button>
                <button onClick={confirmModal.onConfirm} className="flex-1 py-3 rounded-xl bg-red-600 text-white font-bold">Delete</button>
              </div>
            </div>
          </div>
        )}
        {isAttendingOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white p-4 sm:p-8 rounded-3xl w-full max-w-2xl max-h-[95vh] overflow-y-auto space-y-8">
              <div className="flex justify-between items-start gap-4">
                <h3 className="text-xl sm:text-3xl font-serif font-bold break-words" style={{ color: ensureVisibleColor(settings.primaryColor) }}>Service: {isAttendingOrder.customerName}</h3>
                <button onClick={() => { setIsAttendingOrder(null); setAttendingStep(1); }} className="p-2 hover:bg-black/5 rounded-full shrink-0" style={{ color: settings.primaryColor }}><X size={24} /></button>
              </div>

              {attendingStep === 1 && (
                <div className="space-y-6">
                  <h4 className="text-xl font-bold border-b pb-2" style={{ color: ensureVisibleColor(settings.primaryColor), borderColor: settings.primaryColor + '20' }}>Step 1: Confirm Services</h4>
                  <div className="space-y-4">
                    {isAttendingOrder.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center p-4 bg-white rounded-2xl border" style={{ borderColor: settings.primaryColor + '20' }}>
                        <div className="space-y-1">
                          <div className="font-bold" style={{ color: settings.primaryColor }}>{item.title}</div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] uppercase font-bold opacity-40 tracking-widest" style={{ color: settings.primaryColor }}>Unit Price:</span>
                            <div className="flex items-center gap-1">
                              <span className="text-sm opacity-60" style={{ color: settings.primaryColor }}>{currencySymbol}</span>
                              <input 
                                type="text" 
                                inputMode="decimal"
                                className="w-24 p-1 border rounded text-sm font-bold outline-none focus:ring-1"
                                style={{ color: settings.primaryColor, borderColor: settings.primaryColor + '40', '--tw-ring-color': settings.primaryColor } as any}
                                value={item.price}
                                onChange={(e) => {
                                  const val = e.target.value.replace(',', '.');
                                  if (val === '' || !isNaN(Number(val))) {
                                    const newItems = [...isAttendingOrder.items];
                                    newItems[idx].price = val === '' ? 0 : parseFloat(val);
                                    const newTotal = newItems.reduce((acc, i) => acc + (i.price * i.quantity), 0);
                                    setIsAttendingOrder({ ...isAttendingOrder, items: newItems, total: newTotal });
                                  }
                                }}
                              />
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <button onClick={() => {
                            const newItems = [...isAttendingOrder.items];
                            if (newItems[idx].quantity > 1) {
                              newItems[idx].quantity--;
                              const newTotal = newItems.reduce((acc, i) => acc + (i.price * i.quantity), 0);
                              setIsAttendingOrder({ ...isAttendingOrder, items: newItems, total: newTotal });
                            } else {
                              newItems.splice(idx, 1);
                              const newTotal = newItems.reduce((acc, i) => acc + (i.price * i.quantity), 0);
                              setIsAttendingOrder({ ...isAttendingOrder, items: newItems, total: newTotal });
                            }
                          }} className="w-8 h-8 rounded-full border flex items-center justify-center" style={{ color: settings.primaryColor, borderColor: settings.primaryColor + '40' }}>-</button>
                          <span className="font-bold" style={{ color: settings.primaryColor }}>{item.quantity}</span>
                          <button onClick={() => {
                            const newItems = [...isAttendingOrder.items];
                            newItems[idx].quantity++;
                            const newTotal = newItems.reduce((acc, i) => acc + (i.price * i.quantity), 0);
                            setIsAttendingOrder({ ...isAttendingOrder, items: newItems, total: newTotal });
                          }} className="w-8 h-8 rounded-full border flex items-center justify-center" style={{ color: settings.primaryColor, borderColor: settings.primaryColor + '40' }}>+</button>
                        </div>
                      </div>
                    ))}

                    {isAttendingOrder.anamneseAnswers && Object.keys(isAttendingOrder.anamneseAnswers).length > 0 && (
                      <div className="p-4 bg-purple-50 border border-purple-100 rounded-2xl space-y-3">
                        <h5 className="font-bold text-xs uppercase opacity-60 flex items-center gap-2">
                          <ClipboardList size={14} className="text-purple-600" /> Respostas da Ficha de Anamnese
                        </h5>
                        <div className="space-y-3 max-h-[200px] overflow-y-auto pr-2 custom-scrollbar">
                          {Object.entries(isAttendingOrder.anamneseAnswers).map(([question, answer], i) => (
                            <div key={i} className="text-xs">
                              <p className="font-bold opacity-70 mb-0.5">{question}</p>
                              <p className="bg-white/80 p-2 rounded-xl border border-purple-100 shadow-sm italic leading-relaxed">{answer as string}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="p-4 border-2 border-dashed rounded-2xl space-y-2" style={{ borderColor: settings.primaryColor + '20' }}>
                      <label className="text-[10px] font-bold uppercase opacity-40 tracking-[0.2em]" style={{ color: settings.primaryColor }}>+ Add more services to this service</label>
                      <select 
                        className="w-full p-3 rounded-xl border bg-white outline-none"
                        style={{ color: settings.primaryColor, borderColor: settings.primaryColor + '20' }}
                        onChange={(e) => {
                          const prod = products.find(p => p.id === e.target.value);
                          if (prod) {
                            const newItems = [...isAttendingOrder.items];
                            newItems.push({
                              productId: prod.id,
                              title: prod.title,
                              price: prod.price,
                              quantity: 1,
                              department: prod.department
                            });
                            const newTotal = newItems.reduce((acc, i) => acc + (i.price * i.quantity), 0);
                            setIsAttendingOrder({ ...isAttendingOrder, items: newItems, total: newTotal });
                            e.target.value = '';
                          }
                        }}
                      >
                        <option value="">Buscar Serviço...</option>
                        {products.map(p => <option key={p.id} value={p.id}>{p.title} ({currencySymbol} {p.price.toFixed(2)})</option>)}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase opacity-40">Anotações do Atendimento</label>
                      <textarea 
                        className="w-full p-3 rounded-xl border focus:ring-1 outline-none" 
                        style={{ color: settings.primaryColor, borderColor: settings.primaryColor + '20', '--tw-ring-color': settings.primaryColor } as any}
                        rows={3} 
                        placeholder="Registre detalhes do atendimento, observações ou anotações para este dia..."
                        value={newFormula}
                        onChange={e => setNewFormula(e.target.value)}
                      />
                    </div>

                    {!showGiftVoucher ? (
                      <button 
                        onClick={() => setShowGiftVoucher(true)}
                        className="w-full py-4 border-2 border-dashed rounded-2xl font-bold text-sm transition-all"
                        style={{ color: settings.primaryColor, borderColor: settings.primaryColor + '40' }}
                      >
                        + ADICIONAR GIFT CARD OU VOUCHER
                      </button>
                    ) : (
                      <div className="p-6 bg-white rounded-2xl border space-y-4" style={{ borderColor: settings.primaryColor + '20' }}>
                        <div className="flex justify-between items-center">
                          <label className="text-xs font-bold uppercase opacity-60" style={{ color: settings.primaryColor }}>Gift Card [-]</label>
                          <div className="flex items-center gap-2">
                            <span className="font-bold" style={{ color: settings.primaryColor }}>{currencySymbol}</span>
                            <input 
                              type="text" 
                              inputMode="decimal"
                              className="w-24 p-2 rounded-lg border text-right font-bold outline-none focus:ring-1" 
                              style={{ color: settings.primaryColor, borderColor: settings.primaryColor + '40', '--tw-ring-color': settings.primaryColor } as any}
                              value={isAttendingOrder.giftCard === 0 ? '' : isAttendingOrder.giftCard} 
                              onChange={e => {
                                const val = e.target.value.replace(',', '.');
                                if (val === '' || !isNaN(Number(val))) {
                                  setIsAttendingOrder({...isAttendingOrder, giftCard: val === '' ? 0 : parseFloat(val)});
                                }
                              }} 
                              placeholder="0.00"
                            />
                          </div>
                        </div>
                        <div className="flex justify-between items-center">
                          <label className="text-xs font-bold uppercase opacity-60" style={{ color: settings.primaryColor }}>Voucher [-]</label>
                          <div className="flex items-center gap-2">
                            <span className="font-bold" style={{ color: settings.primaryColor }}>{currencySymbol}</span>
                            <input 
                              type="text" 
                              inputMode="decimal"
                              className="w-24 p-2 rounded-lg border text-right font-bold outline-none focus:ring-1" 
                              style={{ color: settings.primaryColor, borderColor: settings.primaryColor + '40', '--tw-ring-color': settings.primaryColor } as any}
                              value={isAttendingOrder.voucher === 0 ? '' : isAttendingOrder.voucher} 
                              onChange={e => {
                                const val = e.target.value.replace(',', '.');
                                if (val === '' || !isNaN(Number(val))) {
                                  setIsAttendingOrder({...isAttendingOrder, voucher: val === '' ? 0 : parseFloat(val)});
                                }
                              }} 
                              placeholder="0.00"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="pt-6 border-t space-y-2" style={{ borderColor: settings.primaryColor + '20' }}>
                      <div className="flex justify-between text-lg" style={{ color: ensureVisibleColor(settings.primaryColor) }}>
                        <span>Subtotal</span>
                        <span>{currencySymbol} {isAttendingOrder.total.toFixed(2)}</span>
                      </div>
                      {(isAttendingOrder.giftCard || 0) > 0 && (
                        <div className="flex justify-between text-sm text-red-500">
                          <span>Gift Card</span>
                          <span>-{currencySymbol} {isAttendingOrder.giftCard?.toFixed(2)}</span>
                        </div>
                      )}
                      {(isAttendingOrder.voucher || 0) > 0 && (
                        <div className="flex justify-between text-sm text-red-500">
                          <span>Voucher</span>
                          <span>-{currencySymbol} {isAttendingOrder.voucher?.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-2xl font-bold pt-2" style={{ color: ensureVisibleColor(settings.primaryColor) }}>
                        <span>Total Value</span>
                        <span>{currencySymbol} {(isAttendingOrder.total - (isAttendingOrder.giftCard || 0) - (isAttendingOrder.voucher || 0)).toFixed(2)}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => {
                          const isUSA = settings.whatsappCountryCode === '+1' && settings.currency === 'USD';
                          setAttendingStep(isUSA ? 2 : 3);
                        }} 
                        className="flex-[2] py-4 rounded-2xl font-bold text-lg shadow-xl"
                        style={{ backgroundColor: settings.primaryColor, color: getContrastColor(settings.primaryColor) }}
                      >
                        CONFIRM SERVICES (OK)
                      </button>
                      <button 
                        onClick={() => {
                          setIsOpeningGap(isAttendingOrder);
                          setGapInput({ 
                            start: isAttendingOrder.gapStart || '', 
                            end: isAttendingOrder.gapEnd || '' 
                          });
                        }}
                        className="p-4 rounded-2xl bg-black text-white hover:bg-black/90 transition-all shadow-xl flex items-center justify-center gap-2"
                        title="Abrir Vaga Extra"
                      >
                        <Calendar size={20} />
                        <span className="font-bold">Abrir Vaga</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {attendingStep === 2 && (
                <div className="space-y-6">
                  <h4 className="text-xl font-bold border-b pb-2" style={{ color: settings.primaryColor, borderColor: settings.primaryColor + '20' }}>Step 2: Tip (Gratuity)</h4>
                  <div className="space-y-6">
                    <p className="text-center text-lg opacity-60" style={{ color: settings.primaryColor }}>Would you like to add a tip?</p>
                    <div className="max-w-xs mx-auto space-y-2">
                      <label className="text-xs font-bold uppercase opacity-60" style={{ color: settings.primaryColor }}>Tip / Gratuity</label>
                      <div className="flex items-center gap-2 border-b-2 pb-2" style={{ borderColor: settings.primaryColor }}>
                        <span className="text-2xl font-bold" style={{ color: settings.primaryColor }}>{currencySymbol}</span>
                        <input 
                          type="text" 
                          inputMode="decimal"
                          className="w-full bg-transparent text-3xl font-bold outline-none" 
                          style={{ color: settings.primaryColor }}
                          value={isAttendingOrder.tip === 0 ? '' : isAttendingOrder.tip} 
                          onChange={e => {
                            const val = e.target.value.replace(',', '.');
                            if (val === '' || !isNaN(Number(val))) {
                              setIsAttendingOrder({...isAttendingOrder, tip: val === '' ? 0 : parseFloat(val)});
                            }
                          }} 
                          placeholder="0.00" 
                        />
                      </div>
                    </div>
                    <div className="pt-6 border-t flex justify-between text-3xl font-bold" style={{ color: ensureVisibleColor(settings.primaryColor), borderColor: settings.primaryColor + '20' }}>
                      <span>Total Paid Amount</span>
                      <span>{currencySymbol} {(isAttendingOrder.total + (isAttendingOrder.tip || 0) - (isAttendingOrder.discount || 0) - (isAttendingOrder.giftCard || 0) - (isAttendingOrder.voucher || 0)).toFixed(2)}</span>
                    </div>
                    <div className="flex gap-4">
                      <button onClick={() => setAttendingStep(1)} className="flex-1 py-4 rounded-2xl font-bold text-lg border" style={{ color: settings.primaryColor, borderColor: settings.primaryColor + '20' }}>BACK</button>
                      <button 
                        onClick={() => setAttendingStep(3)} 
                        disabled={isAttendingOrder.tip === undefined}
                        className="flex-1 py-4 rounded-2xl font-bold text-lg shadow-xl disabled:opacity-50"
                        style={{ backgroundColor: settings.primaryColor, color: getContrastColor(settings.primaryColor) }}
                      >
                        NEXT
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {attendingStep === 3 && (
                <div className="space-y-6">
                  <h4 className="text-xl font-bold border-b pb-2" style={{ color: settings.primaryColor, borderColor: settings.primaryColor + '20' }}>Step 3: Payment Method</h4>
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      {(() => {
                        const isUSA = settings.whatsappCountryCode === '+1' && settings.currency === 'USD';
                        const methods = isUSA 
                          ? ['CASH', 'VENMO', 'ZELLE', 'PAYPAL', 'APPLE PAY'] 
                          : ['CASH', 'CARTÃO CRÉDITO', 'CARTÃO DÉBITO', 'PIX', 'PAYPAL'];
                        return methods.map(method => (
                          <button 
                            key={method} 
                            onClick={() => setIsAttendingOrder({...isAttendingOrder, paymentMethod: method})} 
                            className={cn(
                              "p-6 rounded-2xl border-2 font-bold text-lg transition-all", 
                              isAttendingOrder.paymentMethod === method ? "text-white" : "hover:scale-105"
                            )}
                            style={{ 
                              backgroundColor: isAttendingOrder.paymentMethod === method ? settings.primaryColor : 'transparent',
                              borderColor: settings.primaryColor + (isAttendingOrder.paymentMethod === method ? '' : '20'),
                              color: isAttendingOrder.paymentMethod === method ? getContrastColor(settings.primaryColor) : settings.primaryColor
                            }}
                          >
                            {method}
                          </button>
                        ));
                      })()}
                    </div>

                    {isAttendingOrder.paymentMethod && !['CASH', 'CREDIT CARD', 'DEBIT CARD', 'CARTÃO CRÉDITO', 'CARTÃO DÉBITO', 'APPLE PAY'].includes(isAttendingOrder.paymentMethod) && (
                      <div className="p-6 bg-white rounded-3xl border flex flex-col items-center gap-4" style={{ borderColor: settings.primaryColor + '20' }}>
                        <h5 className="font-bold uppercase text-xs opacity-60" style={{ color: settings.primaryColor }}>QR Code {isAttendingOrder.paymentMethod}</h5>
                        {isAttendingOrder.paymentMethod === 'ZELLE' && settings.zelleQR && <img src={settings.zelleQR} className="w-48 h-48 object-contain" />}
                        {isAttendingOrder.paymentMethod === 'VENMO' && settings.venmoQR && <img src={settings.venmoQR} className="w-48 h-48 object-contain" />}
                        {isAttendingOrder.paymentMethod === 'PAYPAL' && settings.paypalQR && <img src={settings.paypalQR} className="w-48 h-48 object-contain" />}
                        {isAttendingOrder.paymentMethod === 'PIX' && settings.pixQR && <img src={settings.pixQR} className="w-48 h-48 object-contain" />}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                      <button 
                        onClick={() => {
                          const postInstructions = isAttendingOrder.items.map(item => {
                            const prod = products.find(p => p.id === item.productId);
                            return prod?.postInstruction;
                          }).filter(Boolean).join('\n\n');
                          
                          if (!postInstructions) {
                            toast.error('Não há instruções pós-atendimento para estes serviços.');
                            return;
                          }
                          
                          const whatsappNumber = isAttendingOrder.phone.replace(/\D/g, '');
                          const countryCode = settings.whatsappCountryCode?.replace(/\D/g, '') || '55';
                          const url = `https://wa.me/${whatsappNumber.startsWith(countryCode) ? '' : countryCode}${whatsappNumber}?text=${encodeURIComponent("*Instruções Pós-Atendimento:*\n\n" + postInstructions)}`;
                          window.open(url, '_blank');
                        }}
                        className="py-3 rounded-2xl border-2 flex items-center justify-center gap-2 font-bold shadow-sm active:scale-95 transition-all outline-none"
                        style={{ color: settings.primaryColor, borderColor: settings.primaryColor + '20' }}
                      >
                        <MessageSquare size={18} /> WHATSAPP
                      </button>

                      <button 
                        onClick={() => {
                          const postInstructions = isAttendingOrder.items.map(item => {
                            const prod = products.find(p => p.id === item.productId);
                            return prod?.postInstruction;
                          }).filter(Boolean).join('\n\n');
                          
                          if (!postInstructions) {
                            toast.error('Não há instruções pós-atendimento para estes serviços.');
                            return;
                          }
                          
                          const phone = isAttendingOrder.phone.replace(/\D/g, '');
                          const url = `sms:${phone}?body=${encodeURIComponent("Instruções Pós-Atendimento:\n\n" + postInstructions)}`;
                          window.location.href = url;
                        }}
                        className="py-3 rounded-2xl border-2 flex items-center justify-center gap-2 font-bold shadow-sm active:scale-95 transition-all outline-none"
                        style={{ color: settings.primaryColor, borderColor: settings.primaryColor + '20' }}
                      >
                        <MessageSquare size={18} /> SMS
                      </button>
                    </div>
                    <div className="flex gap-4">
                      <button 
                        onClick={() => {
                          const isUSA = settings.whatsappCountryCode === '+1' && settings.currency === 'USD';
                          setAttendingStep(isUSA ? 2 : 1);
                        }} 
                        className="flex-1 py-4 rounded-2xl font-bold text-lg border"
                        style={{ color: settings.primaryColor, borderColor: settings.primaryColor + '20' }}
                      >
                        VOLTAR
                      </button>
                      <button 
                        onClick={async () => {
                          if (isSaving) return;
                          if (!isAttendingOrder?.id) {
                            toast.error('Erro: ID do agendamento não encontrado.');
                            return;
                          }
                          setIsSaving(true);
                          try {
                            const finalTotal = (isAttendingOrder.total || 0) + (isAttendingOrder.tip || 0) - (isAttendingOrder.discount || 0) - (isAttendingOrder.giftCard || 0) - (isAttendingOrder.voucher || 0);
                            
                            // Remove id and any undefined fields from payload
                            const { id: orderId, ...updateData } = isAttendingOrder;
                            const cleanUpdateData = Object.fromEntries(
                              Object.entries(updateData).filter(([k, v]) => v !== undefined && typeof v !== 'function')
                            );

                            await updateDoc(doc(db, 'pedidos', isAttendingOrder.id), {
                              ...cleanUpdateData,
                              status: 'completed',
                              total: finalTotal,
                              formulaNotes: newFormula || ''
                            });

                            // Save formula to customer history
                            if (newFormula) {
                              const record = customerRecords.find(r => r.phone === isAttendingOrder.phone);
                              
                              const newEntry = {
                                date: new Date().toISOString(),
                                text: `[Nota de Atendimento] ${newFormula}`,
                                photos: []
                              };
                              
                              if (record) {
                                const updatedFormulas = [newEntry, ...(record.formulas || [])];
                                await updateDoc(doc(db, 'clientes_historico', record.id), { 
                                  formulas: updatedFormulas 
                                });
                              } else {
                                await addDoc(collection(db, 'clientes_historico'), {
                                  name: isAttendingOrder.customerName,
                                  phone: isAttendingOrder.phone,
                                  email: isAttendingOrder.email || '',
                                  formulas: [newEntry],
                                  notes: ''
                                });
                              }
                            }
                            
                            setNewFormula('');
                            const lang = isAttendingOrder.orderLanguage || settings.language || 'pt';
                            const msgs = {
                              pt: {
                                title: 'RESUMO DO ATENDIMENTO',
                                hello: 'Olá',
                                summary: 'Resumo do seu atendimento:',
                                subtotal: 'Subtotal',
                                tip: 'Tip / Gorjeta',
                                discount: 'Desconto',
                                giftCard: 'Gift Card',
                                voucher: 'Voucher',
                                total: 'Total Pago',
                                method: 'Forma de Pagamento',
                                thanks: '_Obrigado pela sua visita ao His & Hers Waxing Studio! ��_\n_Te vejo no próximo atendimento, Nathalia_'
                              },
                              en: {
                                title: 'APPOINTMENT SUMMARY',
                                hello: 'Hello',
                                summary: 'Summary of your appointment:',
                                subtotal: 'Subtotal',
                                tip: 'Tip / Gratuity',
                                discount: 'Discount',
                                giftCard: 'Gift Card',
                                voucher: 'Voucher',
                                total: 'Total Paid',
                                method: 'Payment Method',
                                thanks: '_Thank you for visiting His & Hers Waxing Studio! ��_\n_See you at your next appointment, Nathalia_'
                              },
                              es: {
                                title: 'RESUMEN DE LA CITA',
                                hello: 'Hola',
                                summary: 'Resumen de tu cita:',
                                subtotal: 'Subtotal',
                                tip: 'Propina',
                                discount: 'Descuento',
                                giftCard: 'Tarjeta de Regalo',
                                voucher: 'Cupón',
                                total: 'Total Pagado',
                                method: 'Forma de Pago',
                                thanks: '_¡Gracias por visitar His & Hers Waxing Studio! ��_\n_Nos vemos en su próxima cita, Nathalia_'
                              }
                            };
                            const m = msgs[lang as keyof typeof msgs] || msgs.pt;
                            
                            const thanksMessage = settings.whatsappPostAtendimentoMessage || m.thanks;

                            const message = `${m.hello} *${isAttendingOrder.customerName}*\n` +
                              `${m.summary}\n` +
                              isAttendingOrder.items.map(i => `• ${i.title} : ${currencySymbol} ${(i.price * i.quantity).toFixed(2)}`).join('\n') +
                              (isAttendingOrder.tip ? `\n*${m.tip}:* ${currencySymbol} ${isAttendingOrder.tip.toFixed(2)}` : '') +
                              (isAttendingOrder.discount ? `\n*${m.discount}:* -${currencySymbol} ${isAttendingOrder.discount.toFixed(2)}` : '') +
                              (isAttendingOrder.giftCard ? `\n*${m.giftCard}:* -${currencySymbol} ${isAttendingOrder.giftCard.toFixed(2)}` : '') +
                              (isAttendingOrder.voucher ? `\n*${m.voucher}:* -${currencySymbol} ${isAttendingOrder.voucher.toFixed(2)}` : '') +
                              `\n*${m.total}: ${currencySymbol} ${finalTotal.toFixed(2)}*` +
                              `\n\n${thanksMessage}`;
                            
                            const countryCode = settings.whatsappCountryCode?.replace(/\D/g, '') || '55';
                            let whatsappNumber = isAttendingOrder.phone.replace(/\D/g, '');
                            
                            const url = `https://wa.me/${whatsappNumber.startsWith(countryCode) ? '' : countryCode}${whatsappNumber}?text=${encodeURIComponent(message)}`;
                            window.open(url, '_blank');
                            
                            setIsAttendingOrder(null);
                            setAttendingStep(1);
                            setShowGiftVoucher(false);
                            toast.success('Atendimento finalizado com sucesso!');
                          } catch (err) {
                            console.error("Finalize error:", err);
                            toast.error('Erro ao finalizar atendimento.');
                          } finally {
                            setIsSaving(false);
                          }
                        }} 
                        disabled={!isAttendingOrder.paymentMethod || isSaving} 
                        className="flex-[2] py-4 rounded-2xl font-bold text-lg shadow-xl disabled:opacity-50"
                        style={{ backgroundColor: settings.primaryColor, color: getContrastColor(settings.primaryColor) }}
                      >
                        FINALIZAR ATENDIMENTO
                      </button>
                      <button 
                        onClick={() => {
                          setIsOpeningGap(isAttendingOrder);
                          setGapInput({ 
                            start: isAttendingOrder.gapStart || '', 
                            end: isAttendingOrder.gapEnd || '' 
                          });
                        }}
                        className="p-4 rounded-2xl bg-black text-white hover:bg-black/90 transition-all shadow-xl flex items-center justify-center gap-2"
                        title="Abrir Vaga Extra"
                      >
                        <Calendar size={20} />
                        <span className="font-bold uppercase text-[10px]">Abrir Vaga</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        {/* Modal Abrir Vaga Extras (Profissional) */}
        {isOpeningSlot && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl space-y-6"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <Calendar size={20} style={{ color: settings.primaryColor }} />
                  Abrir Vaga Extras
                </h3>
                <button onClick={() => { setIsOpeningSlot(false); setOpeningSlotProfId(null); }} className="p-2 hover:bg-gray-100 rounded-full">
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold opacity-60 uppercase">Data da Vaga</label>
                  <input 
                    type="date" 
                    className="w-full p-3 rounded-xl border-2 border-gray-100 focus:border-[#865d39] outline-none transition-all"
                    value={newExtraSlot.date || ''}
                    onChange={e => setNewExtraSlot({...newExtraSlot, date: e.target.value})}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold opacity-60 uppercase">Início</label>
                  <input 
                    type="time" 
                    className="w-full p-3 rounded-xl border-2 border-gray-100 focus:border-[#865d39] outline-none transition-all"
                    value={newExtraSlot.start || ''}
                    onChange={e => setNewExtraSlot({...newExtraSlot, start: e.target.value})}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold opacity-60 uppercase">Fim</label>
                  <input 
                    type="time" 
                    className="w-full p-3 rounded-xl border-2 border-gray-100 focus:border-[#865d39] outline-none transition-all"
                    value={newExtraSlot.end || ''}
                    onChange={e => setNewExtraSlot({...newExtraSlot, end: e.target.value})}
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => { setIsOpeningSlot(false); setOpeningSlotProfId(null); }}
                  className="flex-1 py-3 rounded-xl font-bold border-2 border-gray-100 hover:bg-gray-50 transition-all"
                >
                  Cancelar
                </button>
                <button 
                  onClick={async () => {
                    if (newExtraSlot.date && newExtraSlot.start && newExtraSlot.end) {
                      try {
                        const dateParts = newExtraSlot.date.split('-');
                        const formattedDate = `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}`;
                        
                        await addDoc(collection(db, 'horarios_extras'), {
                          profId: openingSlotProfId,
                          date: formattedDate,
                          start: newExtraSlot.start,
                          end: newExtraSlot.end,
                          createdAt: serverTimestamp()
                        });
                        
                        toast.success('Horário extra aberto com sucesso!');
                        setIsOpeningSlot(false);
                        setOpeningSlotProfId(null);
                        setNewExtraSlot({
                          date: new Date().toISOString().split('T')[0],
                          start: '',
                          end: ''
                        });
                      } catch (err) {
                        toast.error('Erro ao abrir vaga');
                      }
                    } else {
                      toast.error('Preencha todos os campos');
                    }
                  }}
                  className="flex-[2] py-3 rounded-xl font-bold shadow-lg active:scale-95 transition-all"
                  style={{ backgroundColor: settings?.primaryColor || '#865d39', color: getContrastColor(settings?.primaryColor || '#865d39') }}
                >
                  Confirmar Vaga
                </button>
              </div>
            </motion.div>
          </div>
        )}
        {isOpeningGap && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl space-y-6"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <Calendar size={20} style={{ color: settings.primaryColor }} />
                  Abrir Vaga Extras
                </h3>
                <button onClick={() => setIsOpeningGap(null)} className="p-2 hover:bg-gray-100 rounded-full">
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold opacity-60 uppercase">Início</label>
                  <input 
                    type="time" 
                    className="w-full p-3 rounded-xl border-2 border-gray-100 focus:border-[#865d39] outline-none transition-all"
                    value={gapInput.start}
                    onChange={e => setGapInput({...gapInput, start: e.target.value})}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold opacity-60 uppercase">Fim</label>
                  <input 
                    type="time" 
                    className="w-full p-3 rounded-xl border-2 border-gray-100 focus:border-[#865d39] outline-none transition-all"
                    value={gapInput.end}
                    onChange={e => setGapInput({...gapInput, end: e.target.value})}
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => setIsOpeningGap(null)}
                  className="flex-1 py-3 rounded-xl font-bold border-2 border-gray-100 hover:bg-gray-50 transition-all"
                >
                  Cancelar
                </button>
                <button 
                  onClick={async () => {
                    if (gapInput.start && gapInput.end) {
                      try {
                        const orderRef = doc(db, 'pedidos', isOpeningGap.id);
                        await updateDoc(orderRef, { 
                          gapStart: gapInput.start, 
                          gapEnd: gapInput.end 
                        });

                        // Also create an entry in horarios_extras so the Menu can see it
                        // We need the professional ID and the date of the order
                        const profId = isOpeningGap.items?.[0]?.professionalId;
                        if (profId) {
                          const dateParts = (isOpeningGap.appointmentDate || '').split('-');
                          const formattedDate = dateParts.length === 3 
                            ? `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}`
                            : isOpeningGap.appointmentDate;

                          await addDoc(collection(db, 'horarios_extras'), {
                            profId: profId,
                            date: formattedDate,
                            start: gapInput.start,
                            end: gapInput.end,
                            orderId: isOpeningGap.id, // Reference to the original order
                            createdAt: serverTimestamp()
                          });
                        }

                        toast.success('Vaga aberta com sucesso!');
                        setIsOpeningGap(null);
                      } catch (err) {
                        console.error("Error opening gap:", err);
                        toast.error('Erro ao abrir vaga');
                      }
                    } else {
                      toast.error('Preencha os dois horários');
                    }
                  }}
                  className="flex-[2] py-3 rounded-xl font-bold shadow-lg active:scale-95 transition-all"
                  style={{ backgroundColor: settings?.primaryColor || '#865d39', color: getContrastColor(settings?.primaryColor || '#865d39') }}
                >
                  Confirmar Vaga
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </main>
    </div>
  );
}
