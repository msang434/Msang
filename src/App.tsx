/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { Calculator, Clock, Moon, Sun, Calendar as CalendarIcon, DollarSign, Info, ChevronLeft, ChevronRight, CheckCircle2, XCircle, X, RotateCcw, Save, Trash2, AlertTriangle, Bell, Palette, MessageSquare, Send, Bot, User } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import ReactMarkdown from 'react-markdown';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  Cell, 
  CartesianGrid 
} from 'recharts';
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  eachDayOfInterval, 
  isSameDay, 
  isToday, 
  startOfWeek, 
  endOfWeek,
  addMonths,
  subMonths,
  isSameMonth,
  parseISO,
  getDate,
  setDate,
  isAfter,
  isBefore
} from 'date-fns';
import { vi } from 'date-fns/locale';

const getPayrollMonth = (date: Date) => {
  const day = getDate(date);
  if (day >= 26) {
    return addMonths(startOfMonth(date), 1);
  }
  return startOfMonth(date);
};

const getPayrollMonthStr = (date: Date) => {
  return format(getPayrollMonth(date), 'yyyy-MM');
};

const getPayrollRange = (payrollMonth: Date) => {
  const end = setDate(payrollMonth, 25);
  const start = setDate(subMonths(payrollMonth, 1), 26);
  return { start, end };
};

const FIXED_ALLOWANCE = 56000;

interface HoursState {
  h_hc: string;
  h_pcd: string;
  h_tc: string;
  h_tcnt: string;
  h_tcd: string;
  h_300: string;
  status: 'work' | 'off' | 'none';
}

const EMPTY_HOURS: HoursState = {
  h_hc: '',
  h_pcd: '',
  h_tc: '',
  h_tcnt: '',
  h_tcd: '',
  h_300: '',
  status: 'none',
};

export default function App() {
  const [dailyData, setDailyData] = useState<Record<string, HoursState>>(() => {
    const saved = localStorage.getItem('dailyData');
    return saved ? JSON.parse(saved) : {};
  });
  
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalStep, setModalStep] = useState<'choice' | 'hours'>('choice');
  
  const [allowanceAmount, setAllowanceAmount] = useState('56000');
  const [basicSalary, setBasicSalary] = useState(() => {
    const saved = localStorage.getItem('basicSalary');
    return saved || '6000000';
  });
  
  const [presets, setPresets] = useState(() => {
    const saved = localStorage.getItem('presets_v2');
    if (saved) return JSON.parse(saved);
    return {
      'day_9h': { label: '9h', hours: { h_hc: '8' } },
      'day_11.5h': { label: '11.5h', hours: { h_hc: '8', h_tc: '2.5' } },
      'night_9h': { label: '9h', hours: { h_hc: '2', h_pcd: '6' } },
      'night_11.5h': { label: '11.5h', hours: { h_hc: '2', h_pcd: '6', h_tc: '1.5', h_tcd: '1' } },
      'sun_9h': { label: '9h', hours: { h_tcd: '3.5', h_300: '4.5' } },
      'sun_11.5h': { label: '11.5h', hours: { h_tcd: '3.5', h_300: '7' } },
    };
  });

  const [isEditPresetModalOpen, setIsEditPresetModalOpen] = useState(false);
  const [editingPresetKey, setEditingPresetKey] = useState<string | null>(null);
  const [tempPreset, setTempPreset] = useState<{ label: string; hours: Partial<HoursState> }>({ label: '', hours: {} });

  const [isDarkMode, setIsDarkMode] = useState(() => 
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false
  );
  const [themeColor, setThemeColor] = useState<'blue' | 'green' | 'purple' | 'rose' | 'amber'>(() => {
    const saved = localStorage.getItem('themeColor');
    return (saved as any) || 'blue';
  });

  useEffect(() => {
    localStorage.setItem('themeColor', themeColor);
  }, [themeColor]);

  const themeClasses = {
    blue: {
      primary: 'text-blue-600',
      bg: 'bg-blue-600',
      hover: 'hover:bg-blue-700',
      shadow: 'shadow-blue-200',
      border: 'border-blue-100',
      lightBg: 'bg-blue-50',
      darkBg: 'bg-blue-900/20',
      darkBorder: 'border-blue-800/30',
      accent: 'text-blue-500',
      badge: 'bg-blue-100 text-blue-600',
      darkBadge: 'bg-blue-900/40 text-blue-400',
      ring: 'focus:ring-blue-500/50',
      chart: ['#2563eb', '#3b82f6', '#60a5fa', '#93c5fd'],
      secondary: 'bg-indigo-600',
      muted: 'bg-blue-400'
    },
    green: {
      primary: 'text-emerald-600',
      bg: 'bg-emerald-600',
      hover: 'hover:bg-emerald-700',
      shadow: 'shadow-emerald-200',
      border: 'border-emerald-100',
      lightBg: 'bg-emerald-50',
      darkBg: 'bg-emerald-900/20',
      darkBorder: 'border-emerald-800/30',
      accent: 'text-emerald-500',
      badge: 'bg-emerald-100 text-emerald-600',
      darkBadge: 'bg-emerald-900/40 text-emerald-400',
      ring: 'focus:ring-emerald-500/50',
      chart: ['#059669', '#10b981', '#34d399', '#6ee7b7'],
      secondary: 'bg-teal-600',
      muted: 'bg-emerald-400'
    },
    purple: {
      primary: 'text-purple-600',
      bg: 'bg-purple-600',
      hover: 'hover:bg-purple-700',
      shadow: 'shadow-purple-200',
      border: 'border-purple-100',
      lightBg: 'bg-purple-50',
      darkBg: 'bg-purple-900/20',
      darkBorder: 'border-purple-800/30',
      accent: 'text-purple-500',
      badge: 'bg-purple-100 text-purple-600',
      darkBadge: 'bg-purple-900/40 text-purple-400',
      ring: 'focus:ring-purple-500/50',
      chart: ['#7c3aed', '#8b5cf6', '#a78bfa', '#c4b5fd'],
      secondary: 'bg-violet-600',
      muted: 'bg-purple-400'
    },
    rose: {
      primary: 'text-rose-600',
      bg: 'bg-rose-600',
      hover: 'hover:bg-rose-700',
      shadow: 'shadow-rose-200',
      border: 'border-rose-100',
      lightBg: 'bg-rose-50',
      darkBg: 'bg-rose-900/20',
      darkBorder: 'border-rose-800/30',
      accent: 'text-rose-500',
      badge: 'bg-rose-100 text-rose-600',
      darkBadge: 'bg-rose-900/40 text-rose-400',
      ring: 'focus:ring-rose-500/50',
      chart: ['#e11d48', '#f43f5e', '#fb7185', '#fda4af'],
      secondary: 'bg-pink-600',
      muted: 'bg-rose-400'
    },
    amber: {
      primary: 'text-amber-600',
      bg: 'bg-amber-600',
      hover: 'hover:bg-amber-700',
      shadow: 'shadow-amber-200',
      border: 'border-amber-100',
      lightBg: 'bg-amber-50',
      darkBg: 'bg-amber-900/20',
      darkBorder: 'border-amber-800/30',
      accent: 'text-amber-500',
      badge: 'bg-amber-100 text-amber-600',
      darkBadge: 'bg-amber-900/40 text-amber-400',
      ring: 'focus:ring-amber-500/50',
      chart: ['#d97706', '#f59e0b', '#fbbf24', '#fcd34d'],
      secondary: 'bg-orange-600',
      muted: 'bg-amber-400'
    }
  };

  const currentTheme = themeClasses[themeColor];
  const [shift, setShift] = useState<'day' | 'night'>('night');
  
  const [currentMonth, setCurrentMonth] = useState(() => getPayrollMonth(new Date()));
  const [savedMonths, setSavedMonths] = useState<string[]>(() => {
    const saved = localStorage.getItem('savedMonths');
    return saved ? JSON.parse(saved) : [];
  });

  const [isCumulativeModalOpen, setIsCumulativeModalOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isConfirmResetOpen, setIsConfirmResetOpen] = useState(false);
  const [isSalaryModalOpen, setIsSalaryModalOpen] = useState(false);
  const [isAllowanceModalOpen, setIsAllowanceModalOpen] = useState(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [resetAction, setResetAction] = useState<'all' | 'month' | null>(null);

  // AI Chat State
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isChatSidebarOpen, setIsChatSidebarOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant', content: string, timestamp?: string }[]>(() => {
    const saved = localStorage.getItem('chat_history');
    return saved ? JSON.parse(saved) : [
      { role: 'assistant', content: 'Chào bạn! Tôi là trợ lý AI của Công Cụ Tính Lương. Tôi có thể giúp gì cho bạn hôm nay? Bạn có thể hỏi về cách tính lương, các quy định tăng ca, hoặc nhờ tôi tóm tắt thu nhập của bạn.', timestamp: new Date().toISOString() }
    ];
  });
  const [isTyping, setIsTyping] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);

  useEffect(() => {
    localStorage.setItem('chat_history', JSON.stringify(messages));
  }, [messages]);

  const handleSendMessage = async () => {
    if (!chatInput.trim() || isTyping) return;

    const userMessage = chatInput.trim();
    setChatInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage, timestamp: new Date().toISOString() }]);
    setIsTyping(true);
    setUploadedFiles([]);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const systemInstruction = `
        Bạn là một trợ lý AI thông minh tích hợp trong ứng dụng "Công Cụ Tính Lương".
        Ứng dụng này giúp người dùng theo dõi ngày công và tính lương tự động.
        
        Thông tin hiện tại của người dùng:
        - Lương cơ bản: ${formatCurrency(parseFloat(basicSalary) || 0)}
        - Phụ cấp cố định: ${formatCurrency(parseFloat(allowanceAmount) || 0)}
        - Số ngày đã làm trong tháng này: ${workedCount} ngày
        - Tổng thu nhập dự kiến tháng này: ${formatCurrency(monthlyTotals.finalTotal)}
        - Tổng thu nhập tích lũy: ${formatCurrency(cumulativeStats.grandTotal)}
        
        Quy tắc tính lương trong app:
        - Hành chính (100%): Lương cơ bản / 26 / 8
        - Phụ cấp đêm (130%)
        - Tăng ca (150%)
        - Tăng ca đêm (200%)
        - Tăng ca Chủ Nhật (270%)
        - Tăng ca thêm ngày (210% - chỉ áp dụng cho ca ngày)
        
        Hãy trả lời các câu hỏi của người dùng một cách thân thiện, chuyên nghiệp và hữu ích bằng tiếng Việt.
        Nếu người dùng hỏi về thu nhập, hãy sử dụng các con số thực tế ở trên để trả lời.
      `;

      // Filter out the initial welcome message and map to Gemini format
      const history = messages
        .filter((_, idx) => idx > 0) // Skip welcome message
        .map(m => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }]
        }));

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          ...history,
          { role: 'user', parts: [{ text: userMessage }] }
        ],
        config: {
          systemInstruction,
          temperature: 0.7,
          topP: 0.8,
          topK: 40,
        }
      });

      const aiResponse = response.text || "Xin lỗi, tôi gặp sự cố khi xử lý câu hỏi của bạn. Vui lòng thử lại sau.";
      setMessages(prev => [...prev, { role: 'assistant', content: aiResponse, timestamp: new Date().toISOString() }]);
    } catch (error) {
      console.error("AI Chat Error:", error);
      setMessages(prev => [...prev, { role: 'assistant', content: "Đã có lỗi xảy ra khi kết nối với trí tuệ nhân tạo. Vui lòng kiểm tra kết nối mạng.", timestamp: new Date().toISOString() }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    setUploadedFiles(prev => [...prev, ...files]);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      setUploadedFiles(prev => [...prev, ...files]);
    }
  };

  const removeFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const [notifications, setNotifications] = useState<{ id: string; type: 'info' | 'warning'; message: string; icon: React.ReactNode }[]>([]);

  useEffect(() => {
    const checkNotifications = () => {
      const newNotifications = [];
      const today = new Date();
      const todayStr = format(today, 'yyyy-MM-dd');
      
      // Check if today's data is missing
      if (!dailyData[todayStr]) {
        newNotifications.push({
          id: 'missing-hours',
          type: 'info' as const,
          message: 'Bạn chưa nhập giờ làm cho ngày hôm nay.',
          icon: <Clock size={18} className="text-blue-500" />
        });
      }
      
      // Check if pay period is ending (23rd, 24th, 25th)
      const dayOfMonth = getDate(today);
      const payrollMonth = getPayrollMonth(today);
      const payrollMonthStr = format(payrollMonth, 'yyyy-MM');
      const isSaved = savedMonths.includes(payrollMonthStr);
      
      if (dayOfMonth >= 23 && dayOfMonth <= 25 && !isSaved) {
        newNotifications.push({
          id: 'save-month',
          type: 'warning' as const,
          message: `Kỳ lương sắp kết thúc. Hãy lưu dữ liệu tháng ${format(payrollMonth, 'MM/yyyy')} trước ngày 25.`,
          icon: <AlertTriangle size={18} className="text-amber-500" />
        });
      }
      
      setNotifications(newNotifications);
    };
    
    checkNotifications();
  }, [dailyData, savedMonths]);

  useEffect(() => {
    localStorage.setItem('savedMonths', JSON.stringify(savedMonths));
  }, [savedMonths]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      setIsDarkMode(e.matches);
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    localStorage.setItem('dailyData', JSON.stringify(dailyData));
  }, [dailyData]);

  useEffect(() => {
    localStorage.setItem('basicSalary', basicSalary);
  }, [basicSalary]);

  useEffect(() => {
    localStorage.setItem('presets_v2', JSON.stringify(presets));
  }, [presets]);

  const currentDayData = selectedDate ? (dailyData[selectedDate] || EMPTY_HOURS) : EMPTY_HOURS;

  const handleDayClick = (date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    setSelectedDate(dateStr);
    const existing = dailyData[dateStr];
    if (existing && existing.status === 'work') {
      setModalStep('hours');
    } else {
      setModalStep('choice');
    }
    setIsModalOpen(true);
  };

  const setDayStatus = (status: 'work' | 'off') => {
    if (!selectedDate) return;
    if (status === 'off') {
      setDailyData(prev => ({
        ...prev,
        [selectedDate]: { ...EMPTY_HOURS, status: 'off' }
      }));
      setIsModalOpen(false);
    } else {
      setDailyData(prev => ({
        ...prev,
        [selectedDate]: { ...(prev[selectedDate] || EMPTY_HOURS), status: 'work' }
      }));
      setModalStep('hours');
    }
  };

  const saveHours = () => {
    setIsModalOpen(false);
  };

  const deleteDayData = () => {
    if (!selectedDate) return;
    setDailyData(prev => {
      const newData = { ...prev };
      delete newData[selectedDate];
      return newData;
    });
    setIsModalOpen(false);
  };

  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const goToToday = () => setCurrentMonth(new Date());

  const handleToggleSaveMonth = () => {
    const monthStr = format(currentMonth, 'yyyy-MM');
    if (savedMonths.includes(monthStr)) {
      setSavedMonths(prev => prev.filter(m => m !== monthStr));
    } else {
      setSavedMonths(prev => [...prev, monthStr]);
    }
  };

  const handleResetMonth = () => {
    const { start, end } = payrollRange;
    setDailyData(prev => {
      const newData = { ...prev };
      Object.keys(newData).forEach(dateStr => {
        const d = parseISO(dateStr);
        if ((isAfter(d, start) || isSameDay(d, start)) && (isBefore(d, end) || isSameDay(d, end))) {
          delete newData[dateStr];
        }
      });
      return newData;
    });
    setIsConfirmResetOpen(false);
    setIsResetModalOpen(false);
  };

  const handleResetAll = () => {
    setDailyData(prev => {
      const newData = { ...prev };
      Object.keys(newData).forEach(dateStr => {
        const d = parseISO(dateStr);
        const payrollMonthStr = getPayrollMonthStr(d);
        if (!savedMonths.includes(payrollMonthStr)) {
          delete newData[dateStr];
        }
      });
      return newData;
    });
    setIsConfirmResetOpen(false);
    setIsResetModalOpen(false);
  };

  const confirmReset = (type: 'all' | 'month') => {
    setResetAction(type);
    setIsConfirmResetOpen(true);
  };

  const isCurrentMonthSaved = useMemo(() => {
    return savedMonths.includes(format(currentMonth, 'yyyy-MM'));
  }, [savedMonths, currentMonth]);

  const payrollRange = useMemo(() => getPayrollRange(currentMonth), [currentMonth]);

  const daysInMonth = useMemo(() => {
    const { start, end } = payrollRange;
    const calendarStart = startOfWeek(start, { weekStartsOn: 1 });
    const calendarEnd = endOfWeek(end, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  }, [payrollRange]);

  const workedCount = useMemo(() => {
    const { start, end } = payrollRange;
    return Object.keys(dailyData).filter(d => {
      const date = parseISO(d);
      const data = dailyData[d];
      const isInRange = (isAfter(date, start) || isSameDay(date, start)) && (isBefore(date, end) || isSameDay(date, end));
      return isInRange && data.status === 'work';
    }).length;
  }, [dailyData, payrollRange]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedDate) return;
    const { name, value } = e.target;
    if (value === '' || /^[0-9]*[.,]?[0-9]*$/.test(value)) {
      setDailyData(prev => ({
        ...prev,
        [selectedDate]: {
          ...(prev[selectedDate] || EMPTY_HOURS),
          [name]: value,
          status: 'work'
        }
      }));
    }
  };

  const currentRates = useMemo(() => {
    const salary = parseFloat(basicSalary) || 0;
    const base = salary / 26 / 8;
    return {
      hanh_chinh: base,
      phu_cap_dem: base * 1.3,
      tang_ca: base * 1.5,
      tang_ca_ngay_them: base * 2.1,
      tang_ca_dem: base * 2.0,
      tang_ca_cn: base * 2.7,
    };
  }, [basicSalary]);

  const monthlyTotals = useMemo(() => {
    const parseValue = (val: string) => {
      if (!val) return 0;
      return parseFloat(val.replace(',', '.')) || 0;
    };

    let t_hc = 0, t_pcd = 0, t_tc = 0, t_tcnt = 0, t_tcd = 0, t_300 = 0;
    let totalHours = 0;
    const { start, end } = payrollRange;

    Object.keys(dailyData).forEach(dateStr => {
      const date = parseISO(dateStr);
      const isInRange = (isAfter(date, start) || isSameDay(date, start)) && (isBefore(date, end) || isSameDay(date, end));
      
      if (isInRange) {
        const h = dailyData[dateStr];
        if (h.status === 'work') {
          const dayHours = parseValue(h.h_hc) + parseValue(h.h_pcd) + parseValue(h.h_tc) + 
                          parseValue(h.h_tcnt) + parseValue(h.h_tcd) + parseValue(h.h_300);
          totalHours += dayHours;
          
          t_hc += parseValue(h.h_hc) * currentRates.hanh_chinh;
          t_pcd += parseValue(h.h_pcd) * currentRates.phu_cap_dem;
          t_tc += parseValue(h.h_tc) * currentRates.tang_ca;
          if (shift === 'day') {
            t_tcnt += parseValue(h.h_tcnt) * currentRates.tang_ca_ngay_them;
          }
          t_tcd += parseValue(h.h_tcd) * currentRates.tang_ca_dem;
          t_300 += parseValue(h.h_300) * currentRates.tang_ca_cn;
        }
      }
    });

    const totalHourly = t_hc + t_pcd + t_tc + t_tcnt + t_tcd + t_300;
    const currentAllowance = workedCount > 0 ? parseValue(allowanceAmount) : 0;
    const finalTotal = totalHourly + currentAllowance;

    return {
      t_hc,
      t_pcd,
      t_tc,
      t_tcnt,
      t_tcd,
      t_300,
      totalHourly,
      totalHours,
      currentAllowance,
      finalTotal,
    };
  }, [dailyData, payrollRange, shift, allowanceAmount, workedCount, currentRates]);

  const chartColors = useMemo(() => {
    const base = currentTheme.chart;
    return {
      hc: Array.isArray(base) ? base[0] : base,
      pcd: themeColor === 'blue' ? '#6366f1' : '#6366f1', // Keep some variety but base on theme
      tc: themeColor === 'green' ? '#10b981' : '#10b981',
      tcnt: '#f59e0b',
      tcd: '#4f46e5',
      cn: '#a855f7',
      allowance: '#ec4899'
    };
  }, [themeColor, currentTheme.chart]);

  const chartData = useMemo(() => {
    return [
      { name: 'Hành chính', value: monthlyTotals.t_hc, color: chartColors.hc },
      { name: 'Phụ cấp đêm', value: monthlyTotals.t_pcd, color: chartColors.pcd },
      { name: 'Tăng ca', value: monthlyTotals.t_tc, color: chartColors.tc },
      { name: 'TC thêm ngày', value: monthlyTotals.t_tcnt, color: chartColors.tcnt, hide: shift !== 'day' },
      { name: 'Tăng ca đêm', value: monthlyTotals.t_tcd, color: chartColors.tcd },
      { name: 'TC Chủ Nhật', value: monthlyTotals.t_300, color: chartColors.cn },
      { name: 'Phụ cấp', value: monthlyTotals.currentAllowance, color: chartColors.allowance },
    ].filter(item => !item.hide && item.value > 0);
  }, [monthlyTotals, shift, chartColors]);

  const cumulativeStats = useMemo(() => {
    const parseValue = (val: string) => {
      if (!val) return 0;
      return parseFloat(val.replace(',', '.')) || 0;
    };

    const history = savedMonths.map(monthStr => {
      const payrollMonth = parseISO(monthStr + '-01');
      const { start, end } = getPayrollRange(payrollMonth);
      
      let t_hc = 0, t_pcd = 0, t_tc = 0, t_tcnt = 0, t_tcd = 0, t_300 = 0;
      let totalHours = 0;
      let workedDays = 0;

      Object.keys(dailyData).forEach(dateStr => {
        const date = parseISO(dateStr);
        if ((isAfter(date, start) || isSameDay(date, start)) && (isBefore(date, end) || isSameDay(date, end))) {
          const h = dailyData[dateStr];
          if (h.status === 'work') {
            workedDays++;
            const dayHours = parseValue(h.h_hc) + parseValue(h.h_pcd) + parseValue(h.h_tc) + 
                            parseValue(h.h_tcnt) + parseValue(h.h_tcd) + parseValue(h.h_300);
            totalHours += dayHours;
            
            t_hc += parseValue(h.h_hc) * currentRates.hanh_chinh;
            t_pcd += parseValue(h.h_pcd) * currentRates.phu_cap_dem;
            t_tc += parseValue(h.h_tc) * currentRates.tang_ca;
            if (shift === 'day') {
              t_tcnt += parseValue(h.h_tcnt) * currentRates.tang_ca_ngay_them;
            }
            t_tcd += parseValue(h.h_tcd) * currentRates.tang_ca_dem;
            t_300 += parseValue(h.h_300) * currentRates.tang_ca_cn;
          }
        }
      });

      const total = t_hc + t_pcd + t_tc + t_tcnt + t_tcd + t_300 + (workedDays > 0 ? parseValue(allowanceAmount) : 0);
      return {
        monthStr,
        total,
        totalHours,
        workedDays
      };
    }).sort((a, b) => b.monthStr.localeCompare(a.monthStr));

    const grandTotal = history.reduce((sum, item) => sum + item.total, 0);
    const grandHours = history.reduce((sum, item) => sum + item.totalHours, 0);
    const grandDays = history.reduce((sum, item) => sum + item.workedDays, 0);

    return {
      history,
      grandTotal,
      grandHours,
      grandDays
    };
  }, [savedMonths, dailyData, shift, currentRates, allowanceAmount]);

  const resetHours = () => {
    setDailyData(prev => {
      const newData = { ...prev };
      delete newData[selectedDate];
      return newData;
    });
  };

  const applyPreset = (type: '9h' | '11.5h') => {
    if (!selectedDate) return;
    
    const isSunday = parseISO(selectedDate).getDay() === 0;
    let presetKey = '';
    
    if (isSunday) {
      presetKey = type === '9h' ? 'sun_9h' : 'sun_11.5h';
    } else {
      presetKey = shift === 'night' 
        ? (type === '9h' ? 'night_9h' : 'night_11.5h')
        : (type === '9h' ? 'day_9h' : 'day_11.5h');
    }

    const presetConfig = presets[presetKey as keyof typeof presets];
    
    setDailyData(prev => ({
      ...prev,
      [selectedDate]: {
        ...EMPTY_HOURS,
        ...presetConfig.hours,
        status: 'work'
      }
    }));
  };

  const openEditPreset = (type: '9h' | '11.5h') => {
    const isSunday = parseISO(selectedDate!).getDay() === 0;
    let presetKey = '';
    
    if (isSunday) {
      presetKey = type === '9h' ? 'sun_9h' : 'sun_11.5h';
    } else {
      presetKey = shift === 'night' 
        ? (type === '9h' ? 'night_9h' : 'night_11.5h')
        : (type === '9h' ? 'day_9h' : 'day_11.5h');
    }

    setEditingPresetKey(presetKey);
    setTempPreset(JSON.parse(JSON.stringify(presets[presetKey as keyof typeof presets])));
    setIsEditPresetModalOpen(true);
  };

  const savePreset = () => {
    if (!editingPresetKey) return;
    setPresets(prev => ({
      ...prev,
      [editingPresetKey]: tempPreset
    }));
    setIsEditPresetModalOpen(false);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('vi-VN').format(Math.round(value)) + ' VNĐ';
  };

  const inputFields = [
    { id: 'h_hc', label: 'Hành chính (100%)', icon: <Sun size={18} />, color: 'text-orange-500' },
    { id: 'h_pcd', label: 'Phụ cấp đêm (130%)', icon: <Moon size={18} />, color: 'text-blue-500' },
    { id: 'h_tc', label: 'Tăng ca (150%)', icon: <Clock size={18} />, color: 'text-green-500' },
    { id: 'h_tcnt', label: 'TC thêm ngày (210%)', icon: <Sun size={18} />, color: 'text-yellow-500', visible: shift === 'day' },
    { id: 'h_tcd', label: 'Tăng ca đêm (200%)', icon: <Moon size={18} />, color: 'text-indigo-500' },
    { id: 'h_300', label: 'TC Chủ Nhật (270%)', icon: <Clock size={18} />, color: 'text-purple-500' },
  ];

  return (
    <div className={`min-h-screen transition-all duration-500 font-sans p-3 sm:p-4 md:p-8 gradient-bg text-white selection:bg-purple-500/30`}>
      <div className="max-w-7xl mx-auto">
        <header className="mb-8 sm:mb-12 flex flex-col items-center">
          <div className="w-full flex flex-col sm:flex-row justify-between items-center gap-6 mb-8">
            <div className="flex w-full sm:w-auto gap-3">
              <button 
                onClick={() => setShift('day')}
                className={`flex-1 sm:flex-none px-6 py-3 rounded-2xl text-sm font-bold transition-all flex items-center justify-center gap-2 shadow-lg border backdrop-blur-md ${shift === 'day' ? 'gradient-primary text-white border-white/20' : 'glass text-white/60 border-white/10 hover:bg-white/10'}`}
              >
                <Sun size={18} /> <span>Ca ngày</span>
              </button>
              <button 
                onClick={() => setShift('night')}
                className={`flex-1 sm:flex-none px-6 py-3 rounded-2xl text-sm font-bold transition-all flex items-center justify-center gap-2 shadow-lg border backdrop-blur-md ${shift === 'night' ? 'gradient-primary text-white border-white/20' : 'glass text-white/60 border-white/10 hover:bg-white/10'}`}
              >
                <Moon size={18} /> <span>Ca đêm</span>
              </button>
            </div>
            
            <div className="flex w-full sm:w-auto justify-between sm:justify-end gap-3">
              <div className="relative">
                <button 
                  className="p-3 rounded-2xl glass text-white/80 border-white/10 hover:bg-white/10 transition-all shadow-lg"
                >
                  <Bell size={22} />
                </button>
                {notifications.length > 0 && (
                  <motion.span 
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-bold flex items-center justify-center rounded-full border-2 border-[#0f172a]"
                  >
                    {notifications.length}
                  </motion.span>
                )}
              </div>
              <button 
                onClick={handleToggleSaveMonth}
                className={`flex-1 sm:flex-none px-5 py-3 rounded-2xl text-sm font-bold transition-all flex items-center justify-center gap-2 shadow-lg border ${isCurrentMonthSaved ? 'gradient-accent text-white border-white/20' : 'glass text-white/80 border-white/10 hover:bg-white/10'}`}
              >
                <Save size={18} /> {isCurrentMonthSaved ? 'Đã lưu' : 'Lưu tháng'}
              </button>
              <button 
                onClick={() => setIsResetModalOpen(true)}
                className="p-3 px-5 rounded-2xl glass text-red-400 border-white/10 hover:bg-red-500/10 transition-all shadow-lg font-bold flex items-center gap-2"
              >
                <RotateCcw size={18} /> <span className="hidden sm:inline">Reset</span>
              </button>
              <button 
                onClick={() => setIsThemeModalOpen(true)}
                className="p-3 rounded-2xl glass text-white/80 border-white/10 hover:bg-white/10 transition-all shadow-lg"
              >
                <Palette size={22} className={currentTheme.primary} />
              </button>
              <button 
                onClick={() => setIsDarkMode(!isDarkMode)}
                className="p-3 rounded-2xl glass text-white/80 border-white/10 hover:bg-white/10 transition-all shadow-lg"
              >
                {isDarkMode ? <Sun size={22} className="text-yellow-400" /> : <Moon size={22} className="text-blue-400" />}
              </button>
            </div>
          </div>

          <div className="w-full flex justify-center mb-8">
            <motion.button
              whileHover={{ scale: 1.05, y: -5 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setIsCumulativeModalOpen(true)}
              className="px-10 py-6 rounded-[32px] glass-card shadow-2xl flex flex-col items-center gap-2 transition-all border border-white/10 hover:border-white/20"
            >
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">Tổng thu nhập tích lũy</span>
              <span className="text-3xl font-black font-mono bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                {formatCurrency(cumulativeStats.grandTotal)}
              </span>
              <div className="flex items-center gap-2 mt-1">
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${isDarkMode ? currentTheme.darkBadge : currentTheme.badge}`}>
                  {cumulativeStats.history.length} tháng đã lưu
                </span>
                <Info size={12} className="text-neutral-300" />
              </div>
            </motion.button>
          </div>

          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center justify-center p-4 rounded-3xl glass mb-6 border border-white/10"
          >
            <Calculator className="text-blue-400 mr-3" size={36} />
            <h1 className="text-3xl md:text-4xl font-black tracking-tight bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent">Công Cụ Tính Lương</h1>
          </motion.div>
          <p className="text-white/60 font-medium">Quản lý ngày công và tính toán thu nhập tự động</p>
        </header>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
          {/* Left Column: Calendar */}
          <motion.section 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="xl:col-span-1 space-y-8 order-1"
          >
            <div className="p-8 rounded-[32px] glass shadow-2xl border border-white/10">
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-xl font-bold flex items-center gap-3">
                  <CalendarIcon className="text-blue-400" size={24} />
                  Lịch làm việc
                </h2>
                <div className="flex items-center gap-3">
                  <button onClick={prevMonth} className="p-2 glass hover:bg-white/10 rounded-xl transition-all">
                    <ChevronLeft size={20} />
                  </button>
                  <button onClick={goToToday} className="text-xs font-bold px-3 py-2 glass hover:bg-white/10 rounded-xl transition-all text-white/80">
                    Hôm nay
                  </button>
                  <button onClick={nextMonth} className="p-2 glass hover:bg-white/10 rounded-xl transition-all">
                    <ChevronRight size={20} />
                  </button>
                </div>
              </div>

              <div className="text-center mb-6 flex items-center justify-center gap-3">
                <span className="text-sm font-black uppercase tracking-[0.2em] text-white/40">
                  {format(currentMonth, 'MMMM yyyy', { locale: vi })}
                </span>
                {isCurrentMonthSaved && (
                  <motion.span 
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="px-3 py-1 rounded-full gradient-accent text-white text-[10px] font-bold flex items-center gap-1.5 shadow-lg"
                  >
                    <Save size={12} /> Đã lưu
                  </motion.span>
                )}
              </div>

              <div className="grid grid-cols-7 gap-2 mb-4">
                {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(day => (
                  <div key={day} className="text-[10px] font-black text-white/20 text-center py-1 uppercase tracking-widest">
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-2">
                {daysInMonth.map((day, idx) => {
                  const dateStr = format(day, 'yyyy-MM-dd');
                  const { start, end } = payrollRange;
                  const isInRange = (isAfter(day, start) || isSameDay(day, start)) && (isBefore(day, end) || isSameDay(day, end));
                  const dayData = dailyData[dateStr];
                  const status = dayData?.status || 'none';
                  
                  if (!isInRange) return (
                    <div 
                      key={idx} 
                      className="aspect-square rounded-2xl flex items-center justify-center text-xs opacity-10 text-white"
                    >
                      {format(day, 'd')}
                    </div>
                  );

                  return (
                    <button
                      key={idx}
                      onClick={() => handleDayClick(day)}
                      className={`
                        aspect-square rounded-2xl flex flex-col items-center justify-center text-sm transition-all relative border border-transparent
                        ${(() => {
                          if (status === 'off') return 'bg-red-500 text-white shadow-lg shadow-red-500/20';
                          if (status === 'work') {
                            const isSunday = day.getDay() === 0;
                            const parseValue = (val: string) => {
                              if (!val) return 0;
                              return parseFloat(val.replace(',', '.')) || 0;
                            };
                            const totalPaid = parseValue(dayData.h_hc) + parseValue(dayData.h_pcd) + parseValue(dayData.h_tc) + 
                                             parseValue(dayData.h_tcnt) + parseValue(dayData.h_tcd) + 
                                             parseValue(dayData.h_300);
                            
                            if (isSunday) {
                              if (totalPaid > 8) return 'gradient-primary text-white shadow-lg shadow-purple-500/20';
                              return 'bg-purple-500/80 text-white shadow-lg shadow-purple-500/10';
                            } else {
                              if (totalPaid > 9) return 'gradient-primary text-white shadow-lg shadow-blue-500/20';
                              return 'bg-blue-500/80 text-white shadow-lg shadow-blue-500/10';
                            }
                          }
                          return 'glass hover:bg-white/10 text-white/60';
                        })()}
                        ${isToday(day) && status === 'none' ? 'border-white/40 bg-white/5' : ''}
                      `}
                    >
                      <span className="font-bold">{format(day, 'd')}</span>
                      {status === 'work' && (
                        <motion.div 
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className="absolute top-1.5 left-1.5"
                        >
                          <CheckCircle2 size={12} />
                        </motion.div>
                      )}
                      {status === 'off' && (
                        <motion.div 
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className="absolute top-1.5 left-1.5"
                        >
                          <XCircle size={12} />
                        </motion.div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-8 pt-8 border-t border-white/10 flex flex-col gap-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-white/40 uppercase tracking-wider">Ngày làm trong tháng:</span>
                  <span className="text-2xl font-black bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">{workedCount} ngày</span>
                </div>
                
                {/* Legend */}
                <div className="grid grid-cols-2 gap-y-3 gap-x-4 mt-2">
                  <div className="flex items-center gap-2.5 text-[10px] font-black uppercase tracking-widest text-white/30">
                    <div className="w-3 h-3 rounded-full bg-blue-500/80" /> {shift === 'night' ? presets['night_9h'].label : presets['day_9h'].label} Thường
                  </div>
                  <div className="flex items-center gap-2.5 text-[10px] font-black uppercase tracking-widest text-white/30">
                    <div className="w-3 h-3 rounded-full gradient-primary" /> {shift === 'night' ? presets['night_11.5h'].label : presets['day_11.5h'].label} Tăng ca
                  </div>
                  <div className="flex items-center gap-2.5 text-[10px] font-black uppercase tracking-widest text-white/30">
                    <div className="w-3 h-3 rounded-full bg-purple-500/80" /> CN {presets['sun_9h'].label} (Thường)
                  </div>
                  <div className="flex items-center gap-2.5 text-[10px] font-black uppercase tracking-widest text-white/30">
                    <div className="w-3 h-3 rounded-full gradient-primary opacity-90" /> CN {presets['sun_11.5h'].label} (Tăng ca)
                  </div>
                  <div className="flex items-center gap-2.5 text-[10px] font-black uppercase tracking-widest text-white/30">
                    <div className="w-3 h-3 rounded-full bg-red-500" /> Ngày nghỉ
                  </div>
                </div>

                <div className="p-4 rounded-2xl glass-card text-xs text-white/40 flex items-center gap-3 border border-white/5">
                  <Info size={16} className="text-blue-400" />
                  <span className="font-medium">Chọn ngày trên lịch để nhập giờ làm</span>
                </div>
              </div>
            </div>
          </motion.section>

          {/* Middle Column: Allowance Settings */}
          <motion.section 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="xl:col-span-1 p-8 rounded-[32px] glass shadow-2xl border border-white/10 h-fit order-3 xl:order-2"
          >
            <h2 className="text-xl font-bold flex items-center gap-3 mb-8">
              <DollarSign className="text-blue-400" size={24} />
              Cài đặt lương & phụ cấp
            </h2>
            
            <div className="space-y-6">
              <button 
                onClick={() => setIsSalaryModalOpen(true)}
                className="w-full p-6 rounded-[32px] space-y-4 glass-card border border-white/10 text-left transition-all hover:scale-[1.02] active:scale-[0.98] hover:bg-white/5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Calculator className="text-blue-400" size={20} />
                    <span className="text-sm font-black uppercase tracking-widest text-white/80">Lương cơ bản</span>
                  </div>
                  <span className="text-[10px] font-black uppercase px-3 py-1 rounded-full gradient-primary text-white shadow-lg">Chỉnh sửa</span>
                </div>
                
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-white">
                    {formatCurrency(parseFloat(basicSalary) || 0).replace(' VNĐ', '')}
                  </span>
                  <span className="text-xs font-black text-white/40 tracking-widest">VNĐ</span>
                </div>

                <div className="grid grid-cols-2 gap-x-6 gap-y-2 pt-4 border-t border-white/10">
                  <div className="flex justify-between text-[10px] font-black text-white/30 uppercase tracking-widest">
                    <span>HC:</span>
                    <span className="text-white/60">{formatCurrency(currentRates.hanh_chinh)}/h</span>
                  </div>
                  <div className="flex justify-between text-[10px] font-black text-white/30 uppercase tracking-widest">
                    <span>Đêm:</span>
                    <span className="text-white/60">{formatCurrency(currentRates.phu_cap_dem)}/h</span>
                  </div>
                  <div className="flex justify-between text-[10px] font-black text-white/30 uppercase tracking-widest">
                    <span>TC:</span>
                    <span className="text-white/60">{formatCurrency(currentRates.tang_ca)}/h</span>
                  </div>
                  <div className="flex justify-between text-[10px] font-black text-white/30 uppercase tracking-widest">
                    <span>TC Đêm:</span>
                    <span className="text-white/60">{formatCurrency(currentRates.tang_ca_dem)}/h</span>
                  </div>
                </div>
              </button>

              <button 
                onClick={() => setIsAllowanceModalOpen(true)}
                className="w-full p-6 rounded-[32px] space-y-4 glass-card border border-white/10 text-left transition-all hover:scale-[1.02] active:scale-[0.98] hover:bg-white/5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Info className="text-white/40" size={20} />
                    <span className="text-sm font-black uppercase tracking-widest text-white/80">Phụ cấp cố định</span>
                  </div>
                  <span className="text-[10px] font-black uppercase text-white/40 glass px-3 py-1 rounded-full border border-white/10">Chỉnh sửa</span>
                </div>
                
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-white">
                    {formatCurrency(parseFloat(allowanceAmount) || 0).replace(' VNĐ', '')}
                  </span>
                  <span className="text-xs font-black text-white/40 tracking-widest">VNĐ</span>
                </div>
                <p className="text-[10px] text-white/30 font-bold uppercase tracking-widest italic">Tự động cộng vào tổng thu nhập</p>
              </button>
            </div>
          </motion.section>

          {/* Right Column: Results */}
          <motion.section 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="xl:col-span-1 space-y-8 order-2 xl:order-3"
          >
            <div className="p-8 rounded-[32px] glass shadow-2xl border border-white/10">
              <h2 className="text-xl font-bold mb-8 flex items-center gap-3">
                <DollarSign className="text-blue-400" size={24} />
                Chi tiết thu nhập
              </h2>
              <div className="space-y-5">
                {[
                  { label: 'Tiền Hành chính', value: monthlyTotals.t_hc },
                  { label: 'Tiền Phụ cấp đêm', value: monthlyTotals.t_pcd },
                  { label: 'Tiền Tăng ca', value: monthlyTotals.t_tc },
                  { label: 'Tiền TC thêm ngày', value: monthlyTotals.t_tcnt, visible: shift === 'day' },
                  { label: 'Tiền Tăng ca đêm (200%)', value: monthlyTotals.t_tcd },
                  { label: 'Tiền TC Chủ Nhật (270%)', value: monthlyTotals.t_300 },
                  { label: 'Phụ cấp cố định', value: monthlyTotals.currentAllowance, isFixed: true },
                ].filter(item => item.visible !== false).map((item, index) => (
                  <div key={index} className="flex justify-between items-center py-3 border-b border-white/5 last:border-0">
                    <span className="text-sm font-medium text-white/60">{item.label}</span>
                    <span className={`font-mono font-bold text-lg ${item.isFixed ? 'text-blue-400' : 'text-white'}`}>
                      {formatCurrency(item.value)}
                    </span>
                  </div>
                ))}
                
                <div className="flex justify-between items-center py-4 border-t border-white/10 mt-4">
                  <span className="text-sm font-black uppercase tracking-widest text-white/40">Tổng số giờ làm</span>
                  <span className="font-mono font-black text-2xl text-white">
                    {monthlyTotals.totalHours} <span className="text-xs text-white/40">giờ</span>
                  </span>
                </div>
              </div>

              {chartData.length > 0 && (
                <div className="mt-10">
                  <h3 className="text-[10px] font-black uppercase tracking-[0.2em] mb-6 text-white/30">
                    Biểu đồ phân bổ thu nhập
                  </h3>
                  <div className="h-64 sm:h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 20, right: 10, left: 10, bottom: 40 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                        <XAxis 
                          dataKey="name" 
                          tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.4)', fontWeight: 700 }}
                          axisLine={false}
                          tickLine={false}
                          interval={0}
                          angle={-45}
                          textAnchor="end"
                        />
                        <YAxis hide />
                        <Tooltip 
                          cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                          formatter={(value: number) => [formatCurrency(value), 'Số tiền']}
                          contentStyle={{ 
                            backgroundColor: 'rgba(15, 23, 42, 0.9)', 
                            borderColor: 'rgba(255,255,255,0.1)',
                            borderRadius: '16px',
                            fontSize: '12px',
                            color: '#fff',
                            backdropFilter: 'blur(10px)'
                          }}
                        />
                        <Bar dataKey="value" radius={[8, 8, 0, 0]} barSize={32}>
                          {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>

            <motion.div 
              layout
              className="gradient-primary p-10 rounded-[40px] shadow-2xl text-white relative overflow-hidden group"
            >
              <div className="relative z-10">
                <p className="text-white/60 text-xs font-black uppercase tracking-[0.2em] mb-3">Tổng lương tháng {format(currentMonth, 'MM')}</p>
                <AnimatePresence mode="wait">
                  <motion.h3 
                    key={monthlyTotals.finalTotal}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 1.1 }}
                    className="text-5xl font-black tracking-tighter"
                  >
                    {formatCurrency(monthlyTotals.finalTotal)}
                  </motion.h3>
                </AnimatePresence>
              </div>
              <div className="absolute -right-12 -bottom-12 opacity-10 group-hover:scale-110 transition-transform duration-700">
                <DollarSign size={200} />
              </div>
            </motion.div>
          </motion.section>
        </div>

        <footer className="mt-12 text-center text-neutral-400 text-sm">
          <p>© 2026 Công Cụ Tính Lương Tự Động • Dữ liệu lịch được lưu cục bộ</p>
        </footer>
      </div>

      {/* AI Chat Assistant */}
      <div className="fixed bottom-8 right-8 z-[100]">
        <AnimatePresence>
          {isChatOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20, transformOrigin: 'bottom right' }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="absolute bottom-24 right-0 w-[90vw] sm:w-[600px] md:w-[800px] h-[750px] max-h-[80vh] rounded-[32px] shadow-2xl glass border border-white/20 flex overflow-hidden"
            >
              {/* Chat Sidebar (History) */}
              <AnimatePresence>
                {isChatSidebarOpen && (
                  <motion.div
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: 260, opacity: 1 }}
                    exit={{ width: 0, opacity: 0 }}
                    className="h-full glass-dark border-r border-white/10 flex flex-col overflow-hidden shrink-0"
                  >
                    <div className="p-6 border-b border-white/10 flex items-center justify-between">
                      <h5 className="font-black text-xs uppercase tracking-widest text-white/60">Lịch sử</h5>
                      <button onClick={() => setMessages([{ role: 'assistant', content: 'Chào bạn! Tôi là trợ lý AI của Công Cụ Tính Lương. Tôi có thể giúp gì cho bạn hôm nay?', timestamp: new Date().toISOString() }])} className="p-1.5 hover:bg-white/10 rounded-lg transition-all text-white/40">
                        <RotateCcw size={14} />
                      </button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
                      {messages.filter(m => m.role === 'user').map((m, i) => (
                        <button key={i} className="w-full text-left p-3 rounded-xl hover:bg-white/5 transition-all group">
                          <p className="text-xs text-white/60 line-clamp-2 group-hover:text-white transition-colors">{m.content}</p>
                          <p className="text-[8px] text-white/20 mt-1 uppercase tracking-widest font-bold">
                            {m.timestamp ? format(parseISO(m.timestamp), 'HH:mm - dd/MM') : ''}
                          </p>
                        </button>
                      ))}
                      {messages.filter(m => m.role === 'user').length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center text-center p-6 opacity-20">
                          <MessageSquare size={32} className="mb-2" />
                          <p className="text-[10px] font-bold uppercase tracking-widest">Chưa có hội thoại</p>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex-1 flex flex-col h-full overflow-hidden">
                {/* Chat Header */}
                <div className="p-6 flex items-center justify-between glass-dark border-b border-white/10">
                  <div className="flex items-center gap-4">
                    <button 
                      onClick={() => setIsChatSidebarOpen(!isChatSidebarOpen)}
                      className={`p-2 rounded-xl transition-all ${isChatSidebarOpen ? 'bg-white/10 text-white' : 'text-white/40 hover:bg-white/10'}`}
                    >
                      <Clock size={20} />
                    </button>
                    <div className="w-12 h-12 rounded-2xl gradient-primary flex items-center justify-center shadow-lg">
                      <Bot size={28} className="text-white" />
                    </div>
                    <div>
                      <h4 className="font-black text-sm uppercase tracking-widest text-white">Trợ lý AI Thông Minh</h4>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                        <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Đang trực tuyến</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => setIsChatOpen(false)}
                      className="p-2 hover:bg-white/10 rounded-xl transition-all text-white/60"
                    >
                      <X size={24} />
                    </button>
                  </div>
                </div>

                {/* Chat Messages */}
                <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar bg-black/20">
                  {messages.map((msg, idx) => (
                    <div 
                      key={idx} 
                      className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-xl shadow-lg shrink-0 ${msg.role === 'user' ? 'gradient-accent' : 'glass border border-white/10'}`}>
                        {msg.role === 'user' ? <User size={20} className="text-white" /> : <Bot size={20} className="text-white" />}
                      </div>
                      <div className={`max-w-[80%] space-y-1 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                        <div className={`p-5 rounded-[28px] text-sm shadow-2xl leading-relaxed ${
                          msg.role === 'user' 
                            ? 'gradient-primary text-white rounded-tr-none' 
                            : 'glass border border-white/10 text-white/90 rounded-tl-none'
                        }`}>
                          <div className="markdown-body prose prose-sm prose-invert max-w-none">
                            <ReactMarkdown>{msg.content}</ReactMarkdown>
                          </div>
                        </div>
                        {msg.timestamp && (
                          <p className={`text-[9px] font-black uppercase tracking-widest text-white/20 px-2 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                            {format(parseISO(msg.timestamp), 'HH:mm')}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                  {isTyping && (
                    <div className="flex gap-4">
                      <div className="w-10 h-10 rounded-2xl glass border border-white/10 flex items-center justify-center text-xl">
                        <Bot size={20} className="text-white/40" />
                      </div>
                      <div className="p-5 rounded-[28px] rounded-tl-none glass border border-white/10">
                        <div className="flex gap-1.5">
                          <div className="w-2 h-2 rounded-full bg-blue-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                          <div className="w-2 h-2 rounded-full bg-blue-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                          <div className="w-2 h-2 rounded-full bg-blue-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Chat Input Area */}
                <div className="p-6 glass-dark border-t border-white/10">
                  {uploadedFiles.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-4">
                      {uploadedFiles.map((file, i) => (
                        <div key={i} className="flex items-center gap-2 px-3 py-1.5 rounded-full glass border border-white/10 text-[10px] font-bold text-white/60">
                          <span className="truncate max-w-[100px]">{file.name}</span>
                          <button onClick={() => removeFile(i)} className="hover:text-red-400 transition-colors">
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  <div 
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`relative flex flex-col glass-input rounded-[32px] border transition-all ${isDragging ? 'border-blue-500 bg-blue-500/10' : 'border-white/10 focus-within:border-purple-500/50'}`}
                  >
                    <div className="flex items-center p-2 pr-3">
                      <label className="p-3 rounded-2xl hover:bg-white/10 text-white/40 cursor-pointer transition-all">
                        <input type="file" multiple className="hidden" onChange={handleFileSelect} />
                        <Send size={20} className="rotate-[-45deg]" />
                      </label>
                      <textarea 
                        rows={1}
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSendMessage();
                          }
                        }}
                        placeholder="Hỏi tôi bất cứ điều gì... (Hỗ trợ Markdown)"
                        className="flex-1 bg-transparent px-4 py-3 text-sm text-white outline-none placeholder:text-white/20 resize-none max-h-32 custom-scrollbar"
                      />
                      <button 
                        onClick={handleSendMessage}
                        disabled={!chatInput.trim() || isTyping}
                        className="p-3.5 rounded-2xl gradient-primary text-white shadow-xl transition-all disabled:opacity-30 disabled:scale-100 active:scale-95 hover:scale-105"
                      >
                        <Send size={22} />
                      </button>
                    </div>
                    <div className="flex items-center justify-between px-6 pb-3">
                      <div className="flex gap-4">
                        <span className="text-[9px] font-black uppercase tracking-widest text-white/20 flex items-center gap-1">
                          <Info size={10} /> Markdown hỗ trợ
                        </span>
                        <span className="text-[9px] font-black uppercase tracking-widest text-white/20 flex items-center gap-1">
                          <RotateCcw size={10} /> Kéo thả file
                        </span>
                      </div>
                      <span className="text-[9px] font-black uppercase tracking-widest text-white/20">
                        Shift + Enter để xuống dòng
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          whileHover={{ scale: 1.1, rotate: 5 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => setIsChatOpen(!isChatOpen)}
          className="w-16 h-16 rounded-[24px] shadow-2xl flex items-center justify-center text-white relative gradient-primary border border-white/20"
        >
          {isChatOpen ? <X size={32} /> : <MessageSquare size={32} />}
          {!isChatOpen && (
            <span className="absolute -top-1 -right-1 w-6 h-6 gradient-accent rounded-full border-2 border-[#1e1b4b] flex items-center justify-center text-[10px] font-black shadow-lg">
              1
            </span>
          )}
        </motion.button>
      </div>

      {/* Cumulative History Modal */}
      <AnimatePresence>
        {isCumulativeModalOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCumulativeModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className={`relative w-full max-w-2xl p-6 sm:p-8 sm:rounded-3xl rounded-t-3xl shadow-2xl border overflow-hidden flex flex-col max-h-[90vh] ${isDarkMode ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-100'}`}
            >
              <button 
                onClick={() => setIsCumulativeModalOpen(false)}
                className="absolute top-6 right-6 p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors"
              >
                <X size={20} />
              </button>

              <div className="mb-8">
                <h3 className="text-2xl font-bold flex items-center gap-3">
                  <div className={`p-2 rounded-xl ${isDarkMode ? currentTheme.darkBadge : currentTheme.badge}`}>
                    <DollarSign size={24} />
                  </div>
                  Thống kê tích lũy
                </h3>
                <p className={`text-sm mt-2 ${isDarkMode ? 'text-neutral-400' : 'text-neutral-500'}`}>
                  Tổng hợp thu nhập từ tất cả các tháng bạn đã lưu.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-8">
                <div className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-neutral-800 border-neutral-700' : 'bg-neutral-50 border-neutral-100'}`}>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">Tổng thực nhận</p>
                  <p className={`text-lg font-bold font-mono ${currentTheme.primary}`}>{formatCurrency(cumulativeStats.grandTotal)}</p>
                </div>
                <div className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-neutral-800 border-neutral-700' : 'bg-neutral-50 border-neutral-100'}`}>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">Tổng giờ làm</p>
                  <p className={`text-lg font-bold font-mono ${currentTheme.primary}`}>{cumulativeStats.grandHours} giờ</p>
                </div>
                <div className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-neutral-800 border-neutral-700' : 'bg-neutral-50 border-neutral-100'}`}>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">Tổng ngày công</p>
                  <p className={`text-lg font-bold font-mono ${currentTheme.primary}`}>{cumulativeStats.grandDays} ngày</p>
                </div>
              </div>

              <div className="space-y-3 max-h-full overflow-y-auto pr-2 custom-scrollbar">
                {cumulativeStats.history.length > 0 ? (
                  cumulativeStats.history.map((item) => (
                    <div 
                      key={item.monthStr}
                      className={`p-4 rounded-2xl border flex items-center justify-between transition-all hover:scale-[1.01] ${isDarkMode ? 'bg-neutral-800/50 border-neutral-700 hover:bg-neutral-800' : 'bg-white border-neutral-100 hover:bg-neutral-50'}`}
                    >
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center ${isDarkMode ? currentTheme.darkBadge : currentTheme.badge}`}>
                          <span className="text-[10px] font-bold uppercase leading-none">{format(parseISO(item.monthStr + '-01'), 'MMM')}</span>
                          <span className="text-lg font-black leading-none">{format(parseISO(item.monthStr + '-01'), 'yy')}</span>
                        </div>
                        <div>
                          <p className="font-bold text-sm">Tháng {format(parseISO(item.monthStr + '-01'), 'MM/yyyy')}</p>
                          <p className="text-[10px] text-neutral-400 font-medium">
                            {item.workedDays} ngày công • {item.totalHours} giờ làm
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={`font-mono font-bold ${currentTheme.primary}`}>{formatCurrency(item.total)}</p>
                        <button 
                          onClick={() => {
                            setCurrentMonth(getPayrollMonth(parseISO(item.monthStr + '-01')));
                            setIsCumulativeModalOpen(false);
                          }}
                          className={`text-[10px] font-bold hover:underline ${currentTheme.primary}`}
                        >
                          Xem chi tiết
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 bg-neutral-100 dark:bg-neutral-800 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Save className="text-neutral-300" size={32} />
                    </div>
                    <p className="text-neutral-400 text-sm">Chưa có tháng nào được lưu.</p>
                    <p className="text-[10px] text-neutral-500 mt-1">Hãy ấn "Lưu tháng" để bắt đầu tích lũy thu nhập.</p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Popup */}
      <AnimatePresence>
        {isModalOpen && selectedDate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className={`relative w-full max-w-md p-6 rounded-3xl shadow-2xl border max-h-[90vh] overflow-y-auto ${isDarkMode ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-100'}`}
            >
              <button 
                onClick={() => setIsModalOpen(false)}
                className="absolute top-4 right-4 p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors"
              >
                <X size={20} />
              </button>

              <div className="mb-6">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <CalendarIcon className={currentTheme.primary} size={24} />
                  Ngày {format(parseISO(selectedDate), 'dd/MM/yyyy')}
                </h3>
              </div>

              {modalStep === 'choice' ? (
                <div className="space-y-4">
                  <p className={`text-sm ${isDarkMode ? 'text-neutral-400' : 'text-neutral-500'}`}>Bạn muốn đánh dấu ngày này là:</p>
                  <div className="grid grid-cols-2 gap-4">
                    <button 
                      onClick={() => setDayStatus('work')}
                      className={`flex flex-col items-center gap-3 p-6 rounded-2xl border-2 transition-all font-bold group ${isDarkMode ? `${currentTheme.darkBg} ${currentTheme.darkBorder} ${currentTheme.primary}` : `${currentTheme.lightBg} ${currentTheme.border} ${currentTheme.primary} hover:bg-opacity-80`}`}
                    >
                      <div className={`w-12 h-12 rounded-full text-white flex items-center justify-center shadow-lg ${currentTheme.shadow} ${currentTheme.bg} group-hover:scale-110 transition-transform`}>
                        <CheckCircle2 size={24} />
                      </div>
                      Đi làm
                    </button>
                    <button 
                      onClick={() => setDayStatus('off')}
                      className={`flex flex-col items-center gap-3 p-6 rounded-2xl border-2 transition-all font-bold group ${isDarkMode ? 'bg-red-900/20 border-red-800/30 text-red-400' : 'bg-red-50 border-red-100 text-red-700 hover:bg-red-100'}`}
                    >
                      <div className="w-12 h-12 rounded-full bg-red-500 text-white flex items-center justify-center shadow-lg shadow-red-200 group-hover:scale-110 transition-transform">
                        <X size={24} />
                      </div>
                      Ngày nghỉ
                    </button>
                  </div>
                  {currentDayData.status !== 'none' && (
                    <button 
                      onClick={deleteDayData}
                      className="w-full py-3 text-sm text-red-500 font-medium hover:bg-red-50 rounded-xl transition-colors mt-4"
                    >
                      Xoá dữ liệu ngày này
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Presets Section */}
                  <div className="space-y-3">
                    <p className={`text-xs font-bold uppercase tracking-wider ${isDarkMode ? 'text-neutral-500' : 'text-neutral-400'}`}>Chọn nhanh giờ làm</p>
                    <div className="grid grid-cols-2 gap-2">
                      {parseISO(selectedDate).getDay() === 0 ? (
                        <>
                          <button 
                            onClick={() => applyPreset('11.5h')}
                            className={`p-3 pr-10 rounded-xl border text-sm font-bold transition-all flex items-center justify-center gap-2 relative group ${isDarkMode ? 'bg-neutral-800 border-neutral-700 hover:bg-neutral-700' : 'bg-neutral-50 border-neutral-200 hover:bg-neutral-100'}`}
                          >
                            <span 
                              onClick={(e) => { e.stopPropagation(); openEditPreset('11.5h'); }}
                              className="absolute right-2 text-lg hover:scale-125 transition-transform"
                            >
                              🐷
                            </span>
                            Làm CN {presets['sun_11.5h'].label}
                          </button>
                          <button 
                            onClick={() => applyPreset('9h')}
                            className={`p-3 pr-10 rounded-xl border text-sm font-bold transition-all flex items-center justify-center gap-2 relative group ${isDarkMode ? 'bg-neutral-800 border-neutral-700 hover:bg-neutral-700' : 'bg-neutral-50 border-neutral-200 hover:bg-neutral-100'}`}
                          >
                            <span 
                              onClick={(e) => { e.stopPropagation(); openEditPreset('9h'); }}
                              className="absolute right-2 text-lg hover:scale-125 transition-transform"
                            >
                              🐷
                            </span>
                            Làm CN {presets['sun_9h'].label}
                          </button>
                        </>
                      ) : (
                        <>
                          <button 
                            onClick={() => applyPreset('9h')}
                            className={`p-3 pr-10 rounded-xl border text-sm font-bold transition-all flex items-center justify-center gap-2 relative group ${isDarkMode ? 'bg-neutral-800 border-neutral-700 hover:bg-neutral-700' : 'bg-neutral-50 border-neutral-200 hover:bg-neutral-100'}`}
                          >
                            <span 
                              onClick={(e) => { e.stopPropagation(); openEditPreset('9h'); }}
                              className="absolute right-2 text-lg hover:scale-125 transition-transform"
                            >
                              🐷
                            </span>
                            Làm {shift === 'night' ? presets['night_9h'].label : presets['day_9h'].label}
                          </button>
                          <button 
                            onClick={() => applyPreset('11.5h')}
                            className={`p-3 pr-10 rounded-xl border text-sm font-bold transition-all flex items-center justify-center gap-2 relative group ${isDarkMode ? 'bg-neutral-800 border-neutral-700 hover:bg-neutral-700' : 'bg-neutral-50 border-neutral-200 hover:bg-neutral-100'}`}
                          >
                            <span 
                              onClick={(e) => { e.stopPropagation(); openEditPreset('11.5h'); }}
                              className="absolute right-2 text-lg hover:scale-125 transition-transform"
                            >
                              🐷
                            </span>
                            Làm {shift === 'night' ? presets['night_11.5h'].label : presets['day_11.5h'].label}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 max-h-[50vh] overflow-y-auto pr-2 custom-scrollbar">
                    {inputFields.filter(f => f.visible !== false).map((field) => (
                      <div key={field.id} className="space-y-2">
                        <label htmlFor={field.id} className={`text-sm font-medium flex items-center ${isDarkMode ? 'text-neutral-400' : 'text-neutral-600'}`}>
                          <span className={`${field.color} mr-2`}>{field.icon}</span>
                          {field.label}
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            inputMode="decimal"
                            id={field.id}
                            name={field.id}
                            value={currentDayData[field.id as keyof HoursState] as string}
                            onChange={handleInputChange}
                            placeholder="0"
                            className={`w-full px-4 py-3 border rounded-xl focus:ring-2 transition-all outline-none ${isDarkMode ? 'bg-neutral-800 border-neutral-700 text-white ' + currentTheme.ring : 'bg-neutral-50 border-neutral-200 text-neutral-900 ' + currentTheme.ring}`}
                          />
                          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-neutral-400 font-mono">giờ</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  <div className="flex gap-3 pt-4">
                    <button 
                      onClick={() => setModalStep('choice')}
                      className={`flex-1 py-3 rounded-xl font-bold transition-all ${isDarkMode ? 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'}`}
                    >
                      Quay lại
                    </button>
                    <button 
                      onClick={saveHours}
                      className={`flex-[2] py-3 text-white rounded-xl font-bold shadow-lg transition-all ${currentTheme.bg} ${currentTheme.hover} ${currentTheme.shadow}`}
                    >
                      Xác nhận & Lưu
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Preset Modal */}
      <AnimatePresence>
        {isEditPresetModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsEditPresetModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className={`relative w-full max-w-md p-6 rounded-3xl shadow-2xl border max-h-[90vh] overflow-y-auto ${isDarkMode ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-100'}`}
            >
              <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                <span>🐷</span> Chỉnh sửa Preset
              </h3>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className={`text-sm font-medium ${isDarkMode ? 'text-neutral-400' : 'text-neutral-600'}`}>Tên hiển thị (ví dụ: 11.5h)</label>
                  <input
                    type="text"
                    value={tempPreset.label}
                    onChange={(e) => setTempPreset({ ...tempPreset, label: e.target.value })}
                    className={`w-full px-4 py-3 border rounded-xl outline-none ${isDarkMode ? 'bg-neutral-800 border-neutral-700 text-white' : 'bg-neutral-50 border-neutral-200 text-neutral-900'}`}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 max-h-[40vh] overflow-y-auto pr-2 custom-scrollbar">
                  {inputFields.filter(f => f.visible !== false).map((field) => (
                    <div key={field.id} className="space-y-2">
                      <label className={`text-sm font-medium flex items-center ${isDarkMode ? 'text-neutral-400' : 'text-neutral-600'}`}>
                        <span className={`${field.color} mr-2`}>{field.icon}</span>
                        {field.label}
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={tempPreset.hours[field.id as keyof HoursState] || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '' || /^[0-9]*[.,]?[0-9]*$/.test(val)) {
                              setTempPreset({
                                ...tempPreset,
                                hours: { ...tempPreset.hours, [field.id]: val }
                              });
                            }
                          }}
                          placeholder="0"
                          className={`w-full px-4 py-3 border rounded-xl outline-none ${isDarkMode ? 'bg-neutral-800 border-neutral-700 text-white' : 'bg-neutral-50 border-neutral-200 text-neutral-900'}`}
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-neutral-400 font-mono">giờ</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-3 pt-4">
                  <button 
                    onClick={() => setIsEditPresetModalOpen(false)}
                    className={`flex-1 py-3 rounded-xl font-bold transition-all ${isDarkMode ? 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'}`}
                  >
                    Hủy
                  </button>
                  <button 
                    onClick={savePreset}
                    className={`flex-[2] py-3 text-white rounded-xl font-bold shadow-lg transition-all ${currentTheme.bg} ${currentTheme.hover} ${currentTheme.shadow}`}
                  >
                    Lưu thay đổi
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Reset Options Modal */}
      <AnimatePresence>
        {isResetModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsResetModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className={`relative w-full max-w-sm p-6 sm:rounded-3xl rounded-t-3xl shadow-2xl border ${isDarkMode ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-100'}`}
            >
              <h3 className="text-xl font-bold mb-6 text-center">Tùy chọn Reset</h3>
              <div className="space-y-3">
                <button 
                  onClick={() => confirmReset('month')}
                  className={`w-full py-4 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all ${isDarkMode ? 'bg-neutral-800 text-white hover:bg-neutral-700' : 'bg-neutral-100 text-neutral-900 hover:bg-neutral-200'}`}
                >
                  <CalendarIcon size={20} /> Reset tháng này
                </button>
                <button 
                  onClick={() => confirmReset('all')}
                  className="w-full py-4 bg-red-500 hover:bg-red-600 text-white rounded-2xl font-bold flex items-center justify-center gap-3 shadow-lg shadow-red-200 transition-all"
                >
                  <Trash2 size={20} /> Reset tất cả
                </button>
                <p className="text-[10px] text-neutral-500 text-center mt-2 px-4 italic">
                  * Reset tất cả sẽ không xoá các tháng đã được nhấn "Lưu tháng"
                </p>
                <button 
                  onClick={() => setIsResetModalOpen(false)}
                  className="w-full py-3 text-sm text-neutral-500 font-medium mt-2"
                >
                  Hủy bỏ
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirmation Modal */}
      <AnimatePresence>
        {isConfirmResetOpen && (
          <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsConfirmResetOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div 
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className={`relative w-full max-w-xs p-8 sm:rounded-3xl rounded-t-3xl shadow-2xl border text-center ${isDarkMode ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-100'}`}
            >
              <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle size={32} />
              </div>
              <h3 className="text-xl font-bold mb-2">Bạn có chắc chắn?</h3>
              <p className={`text-sm mb-8 ${isDarkMode ? 'text-neutral-400' : 'text-neutral-500'}`}>
                {resetAction === 'month' 
                  ? `Dữ liệu của tháng ${format(currentMonth, 'MM/yyyy')} sẽ bị xoá vĩnh viễn.` 
                  : 'Tất cả dữ liệu (ngoại trừ các tháng đã lưu) sẽ bị xoá vĩnh viễn.'}
              </p>
              <div className="flex flex-col gap-2">
                <button 
                  onClick={resetAction === 'month' ? handleResetMonth : handleResetAll}
                  className="w-full py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-all"
                >
                  Xác nhận xoá
                </button>
                <button 
                  onClick={() => setIsConfirmResetOpen(false)}
                  className={`w-full py-3 rounded-xl font-bold transition-all ${isDarkMode ? 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'}`}
                >
                  Hủy
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Theme Selection Modal */}
      <AnimatePresence>
        {isThemeModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsThemeModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className={`relative w-full max-w-sm p-6 sm:rounded-3xl rounded-t-3xl shadow-2xl border ${isDarkMode ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-100'}`}
            >
              <button 
                onClick={() => setIsThemeModalOpen(false)}
                className="absolute top-4 right-4 p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors"
              >
                <X size={20} />
              </button>

              <div className="mb-6">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <Palette className={currentTheme.primary} size={24} />
                  Chọn chủ đề màu
                </h3>
                <p className={`text-sm mt-1 ${isDarkMode ? 'text-neutral-400' : 'text-neutral-500'}`}>Cá nhân hóa giao diện ứng dụng của bạn.</p>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {(Object.keys(themeClasses) as Array<keyof typeof themeClasses>).map((color) => (
                  <button
                    key={color}
                    onClick={() => {
                      setThemeColor(color);
                      setIsThemeModalOpen(false);
                    }}
                    className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${
                      themeColor === color 
                        ? `${isDarkMode ? 'bg-neutral-800 border-' + color + '-500' : 'bg-neutral-50 border-' + color + '-500'} ring-2 ring-${color}-500/20`
                        : `${isDarkMode ? 'bg-neutral-900 border-neutral-800 hover:bg-neutral-800' : 'bg-white border-neutral-100 hover:bg-neutral-50'}`
                    }`}
                    style={{
                      borderColor: themeColor === color ? (color === 'blue' ? '#3b82f6' : color === 'green' ? '#10b981' : color === 'purple' ? '#a855f7' : color === 'rose' ? '#e11d48' : '#f59e0b') : undefined
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full shadow-sm ${themeClasses[color].bg}`} />
                      <span className={`font-bold capitalize ${themeColor === color ? themeClasses[color].primary : ''}`}>
                        {color === 'blue' ? 'Xanh dương' : color === 'green' ? 'Xanh lá' : color === 'purple' ? 'Tím' : color === 'rose' ? 'Hồng' : 'Vàng'}
                      </span>
                    </div>
                    {themeColor === color && (
                      <CheckCircle2 size={20} className={themeClasses[color].primary} />
                    )}
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Basic Salary Modal */}
      <AnimatePresence>
        {isSalaryModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSalaryModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className={`relative w-full max-w-md p-6 rounded-3xl shadow-2xl border max-h-[90vh] overflow-y-auto ${isDarkMode ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-100'}`}
            >
              <button 
                onClick={() => setIsSalaryModalOpen(false)}
                className="absolute top-4 right-4 p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors"
              >
                <X size={20} />
              </button>

              <div className="mb-6">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <Calculator className={currentTheme.primary} size={24} />
                  Lương cơ bản
                </h3>
                <p className={`text-sm mt-1 ${isDarkMode ? 'text-neutral-400' : 'text-neutral-500'}`}>Nhập mức lương cơ bản để tính toán các loại đơn giá.</p>
              </div>

              <div className="space-y-6">
                <div className="relative">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={basicSalary}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '' || /^[0-9]*$/.test(val)) {
                        setBasicSalary(val);
                      }
                    }}
                    placeholder="Nhập lương cơ bản..."
                    className={`w-full px-4 py-4 rounded-2xl border font-bold text-2xl transition-all outline-none ${isDarkMode ? 'bg-neutral-800 border-neutral-700 ' + currentTheme.primary + ' focus:border-' + themeColor + '-500' : 'bg-white border-neutral-200 ' + currentTheme.primary + ' focus:border-' + themeColor + '-400'}`}
                  />
                  <span className={`absolute right-4 top-1/2 -translate-y-1/2 text-sm font-mono font-bold ${currentTheme.accent}`}>VNĐ</span>
                </div>

                <div className="grid grid-cols-1 gap-2 p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-100 dark:border-neutral-700">
                  <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-2">Đơn giá chi tiết (/giờ)</p>
                  {[
                    { label: 'Hành chính (100%)', value: currentRates.hanh_chinh },
                    { label: 'Phụ cấp đêm (130%)', value: currentRates.phu_cap_dem },
                    { label: 'Tăng ca (150%)', value: currentRates.tang_ca },
                    { label: 'TC thêm ngày (210%)', value: currentRates.tang_ca_ngay_them },
                    { label: 'Tăng ca đêm (200%)', value: currentRates.tang_ca_dem },
                    { label: 'TC Chủ Nhật (270%)', value: currentRates.tang_ca_cn },
                  ].map((rate, i) => (
                    <div key={i} className="flex justify-between items-center py-1.5 border-b last:border-0 border-neutral-100 dark:border-neutral-700">
                      <span className="text-xs text-neutral-500">{rate.label}</span>
                      <span className="text-sm font-mono font-bold text-neutral-700 dark:text-neutral-300">{formatCurrency(rate.value)}</span>
                    </div>
                  ))}
                </div>

                <button 
                  onClick={() => setIsSalaryModalOpen(false)}
                  className={`w-full py-4 text-white rounded-2xl font-bold shadow-lg transition-all ${currentTheme.bg} ${currentTheme.hover} ${currentTheme.shadow}`}
                >
                  Hoàn tất
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Fixed Allowance Modal */}
      <AnimatePresence>
        {isAllowanceModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAllowanceModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className={`relative w-full max-w-md p-6 rounded-3xl shadow-2xl border max-h-[90vh] overflow-y-auto ${isDarkMode ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-100'}`}
            >
              <button 
                onClick={() => setIsAllowanceModalOpen(false)}
                className="absolute top-4 right-4 p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors"
              >
                <X size={20} />
              </button>

              <div className="mb-6">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <Info className={currentTheme.primary} size={24} />
                  Phụ cấp cố định
                </h3>
                <p className={`text-sm mt-1 ${isDarkMode ? 'text-neutral-400' : 'text-neutral-500'}`}>Số tiền này sẽ được tự động cộng vào tổng thu nhập mỗi tháng.</p>
              </div>

              <div className="space-y-6">
                <div className="relative">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={allowanceAmount}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '' || /^[0-9]*$/.test(val)) {
                        setAllowanceAmount(val);
                      }
                    }}
                    placeholder="Nhập số tiền..."
                    className={`w-full px-4 py-4 rounded-2xl border font-bold text-2xl transition-all outline-none ${isDarkMode ? 'bg-neutral-800 border-neutral-700 ' + currentTheme.primary + ' focus:border-' + themeColor + '-500' : 'bg-white border-neutral-200 ' + currentTheme.primary + ' focus:border-' + themeColor + '-400'}`}
                  />
                  <span className={`absolute right-4 top-1/2 -translate-y-1/2 text-sm font-mono font-bold ${currentTheme.accent}`}>VNĐ</span>
                </div>

                <button 
                  onClick={() => setIsAllowanceModalOpen(false)}
                  className={`w-full py-4 text-white rounded-2xl font-bold shadow-lg transition-all ${currentTheme.bg} ${currentTheme.hover} ${currentTheme.shadow}`}
                >
                  Hoàn tất
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Notifications */}
      <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3 pointer-events-none">
        <AnimatePresence>
          {notifications.map((notif) => (
            <motion.div
              key={notif.id}
              initial={{ opacity: 0, x: 50, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 50, scale: 0.9 }}
              className={`pointer-events-auto flex items-center gap-3 p-4 rounded-2xl shadow-xl border max-w-xs backdrop-blur-md ${
                isDarkMode 
                  ? 'bg-neutral-800/90 border-neutral-700 text-white' 
                  : 'bg-white/90 border-neutral-100 text-neutral-900'
              }`}
            >
              <div className={`p-2 rounded-xl shrink-0 ${
                notif.type === 'warning' ? 'bg-amber-100 text-amber-600' : `${isDarkMode ? currentTheme.darkBadge : currentTheme.badge}`
              }`}>
                {notif.icon}
              </div>
              <div className="flex-1">
                <p className="text-xs font-bold leading-tight">{notif.message}</p>
              </div>
              <button 
                onClick={() => setNotifications(prev => prev.filter(n => n.id !== notif.id))}
                className="p-1 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors"
              >
                <X size={14} className="text-neutral-400" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
