/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { Calculator, Clock, Moon, Sun, Calendar as CalendarIcon, DollarSign, Info, ChevronLeft, ChevronRight, CheckCircle2, XCircle, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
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
  parseISO
} from 'date-fns';
import { vi } from 'date-fns/locale';

const RATES = {
  hanh_chinh: 28846,
  phu_cap_dem: 37500,
  tang_ca: 43269,
  tang_ca_ngay_them: 60577,
  tang_ca_dem: 57692,
  tang_ca_cn: 77884, // 270%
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
  const [includeAllowance, setIncludeAllowance] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => 
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false
  );
  const [shift, setShift] = useState<'day' | 'night'>('night');
  
  const [currentMonth, setCurrentMonth] = useState(new Date());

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

  const daysInMonth = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  const workedCount = useMemo(() => {
    return Object.keys(dailyData).filter(d => {
      const date = parseISO(d);
      const data = dailyData[d];
      return isSameMonth(date, currentMonth) && data.status === 'work';
    }).length;
  }, [dailyData, currentMonth]);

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

  const monthlyTotals = useMemo(() => {
    const parseValue = (val: string) => {
      if (!val) return 0;
      return parseFloat(val.replace(',', '.')) || 0;
    };

    let t_hc = 0, t_pcd = 0, t_tc = 0, t_tcnt = 0, t_tcd = 0, t_300 = 0;
    let workedDaysInMonth = 0;

    Object.keys(dailyData).forEach(dateStr => {
      const date = parseISO(dateStr);
      if (isSameMonth(date, currentMonth)) {
        const h = dailyData[dateStr];
        if (h.status === 'work') {
          workedDaysInMonth++;
          t_hc += parseValue(h.h_hc) * RATES.hanh_chinh;
          t_pcd += parseValue(h.h_pcd) * RATES.phu_cap_dem;
          t_tc += parseValue(h.h_tc) * RATES.tang_ca;
          if (shift === 'day') {
            t_tcnt += parseValue(h.h_tcnt) * RATES.tang_ca_ngay_them;
          }
          t_tcd += parseValue(h.h_tcd) * RATES.tang_ca_dem;
          t_300 += parseValue(h.h_300) * RATES.tang_ca_cn;
        }
      }
    });

    const totalHourly = t_hc + t_pcd + t_tc + t_tcnt + t_tcd + t_300;
    const currentAllowance = includeAllowance ? parseValue(allowanceAmount) : 0;
    const finalTotal = totalHourly + currentAllowance;

    return {
      t_hc,
      t_pcd,
      t_tc,
      t_tcnt,
      t_tcd,
      t_300,
      totalHourly,
      currentAllowance,
      finalTotal,
    };
  }, [dailyData, currentMonth, includeAllowance, shift, allowanceAmount]);

  const resetHours = () => {
    setDailyData(prev => {
      const newData = { ...prev };
      delete newData[selectedDate];
      return newData;
    });
  };

  const applyPreset = (type: '9h' | '11.5h' | 'cn_11.5h' | 'cn_9h') => {
    if (!selectedDate) return;
    
    let presetHours: Partial<HoursState> = {};
    
    switch (type) {
      case '9h':
        presetHours = { h_pcd: '2', h_tc: '6' };
        break;
      case '11.5h':
        presetHours = { h_pcd: '2', h_tc: '7.5', h_tcd: '1' };
        break;
      case 'cn_11.5h':
        presetHours = { h_tcd: '3.5', h_300: '7' };
        break;
      case 'cn_9h':
        presetHours = { h_tcd: '3.5', h_300: '4.5' };
        break;
    }
    
    setDailyData(prev => ({
      ...prev,
      [selectedDate]: {
        ...EMPTY_HOURS,
        ...presetHours,
        status: 'work'
      }
    }));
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
    <div className={`min-h-screen transition-colors duration-300 font-sans p-4 md:p-8 ${isDarkMode ? 'bg-neutral-900 text-white' : 'bg-neutral-50 text-neutral-900'}`}>
      <div className="max-w-6xl mx-auto">
        <header className="mb-8 flex flex-col items-center">
          <div className="w-full flex justify-between items-center mb-6">
            <div className="flex gap-3">
              <button 
                onClick={() => setShift('day')}
                className={`px-6 py-2.5 rounded-2xl text-sm font-bold transition-all flex items-center gap-2 shadow-sm border ${shift === 'day' ? 'bg-orange-500 text-white border-orange-400' : isDarkMode ? 'bg-neutral-800 text-neutral-400 border-neutral-700' : 'bg-white text-neutral-500 border-neutral-200'}`}
              >
                <Sun size={18} /> Ca ngày
              </button>
              <button 
                onClick={() => setShift('night')}
                className={`px-6 py-2.5 rounded-2xl text-sm font-bold transition-all flex items-center gap-2 shadow-sm border ${shift === 'night' ? 'bg-indigo-600 text-white border-indigo-500' : isDarkMode ? 'bg-neutral-800 text-neutral-400 border-neutral-700' : 'bg-white text-neutral-500 border-neutral-200'}`}
              >
                <Moon size={18} /> Ca đêm
              </button>
            </div>
            <button 
              onClick={() => setIsDarkMode(!isDarkMode)}
              className={`p-3 rounded-2xl shadow-sm transition-all border ${isDarkMode ? 'bg-neutral-800 text-yellow-400 border-neutral-700' : 'bg-white text-neutral-600 border-neutral-200'}`}
            >
              {isDarkMode ? <Sun size={24} /> : <Moon size={24} />}
            </button>
          </div>

          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`inline-flex items-center justify-center p-3 rounded-2xl shadow-sm mb-4 ${isDarkMode ? 'bg-neutral-800' : 'bg-white'}`}
          >
            <Calculator className="text-blue-600 mr-3" size={32} />
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Công Cụ Tính Lương</h1>
          </motion.div>
          <p className={isDarkMode ? 'text-neutral-400' : 'text-neutral-500'}>Quản lý ngày công và tính toán thu nhập tự động</p>
        </header>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
          {/* Left Column: Calendar */}
          <motion.section 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="xl:col-span-1 space-y-6"
          >
            <div className={`p-6 rounded-3xl shadow-sm border ${isDarkMode ? 'bg-neutral-800 border-neutral-700' : 'bg-white border-neutral-100'}`}>
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-semibold flex items-center">
                  <CalendarIcon className="mr-2 text-blue-600" size={20} />
                  Lịch làm việc
                </h2>
                <div className="flex items-center gap-2">
                  <button onClick={prevMonth} className="p-1 hover:bg-neutral-100 rounded-lg transition-colors">
                    <ChevronLeft size={20} />
                  </button>
                  <button onClick={goToToday} className="text-xs font-medium px-2 py-1 hover:bg-neutral-100 rounded-lg transition-colors">
                    Hôm nay
                  </button>
                  <button onClick={nextMonth} className="p-1 hover:bg-neutral-100 rounded-lg transition-colors">
                    <ChevronRight size={20} />
                  </button>
                </div>
              </div>

              <div className="text-center mb-4">
                <span className="text-sm font-bold uppercase tracking-widest text-neutral-400">
                  {format(currentMonth, 'MMMM yyyy', { locale: vi })}
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1 mb-2">
                {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(day => (
                  <div key={day} className="text-[10px] font-bold text-neutral-300 text-center py-1">
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {daysInMonth.map((day, idx) => {
                  const dateStr = format(day, 'yyyy-MM-dd');
                  const isCurrentMonth = isSameMonth(day, currentMonth);
                  const dayData = dailyData[dateStr];
                  const status = dayData?.status || 'none';
                  
                  if (!isCurrentMonth) return <div key={idx} className="aspect-square" />;

                  return (
                    <button
                      key={idx}
                      onClick={() => handleDayClick(day)}
                      className={`
                        aspect-square rounded-xl flex flex-col items-center justify-center text-sm transition-all relative
                        ${(() => {
                          if (status === 'off') return 'bg-red-500 text-white shadow-md shadow-red-100';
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
                              if (totalPaid > 8) return 'bg-purple-600 text-white shadow-md shadow-purple-100';
                              return 'bg-orange-500 text-white shadow-md shadow-orange-100';
                            } else {
                              if (totalPaid > 9) return 'bg-indigo-600 text-white shadow-md shadow-indigo-100';
                              return 'bg-blue-600 text-white shadow-md shadow-blue-100';
                            }
                          }
                          return isDarkMode ? 'bg-neutral-800 hover:bg-neutral-700 text-neutral-300' : 'bg-neutral-50 hover:bg-neutral-100 text-neutral-600';
                        })()}
                        ${isToday(day) && status === 'none' ? 'border-2 border-blue-400' : ''}
                      `}
                    >
                      <span className="font-medium">{format(day, 'd')}</span>
                      {status === 'work' && (
                        <motion.div 
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className="absolute top-1 left-1"
                        >
                          <CheckCircle2 size={10} />
                        </motion.div>
                      )}
                      {status === 'off' && (
                        <motion.div 
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className="absolute top-1 left-1"
                        >
                          <XCircle size={10} />
                        </motion.div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 pt-6 border-t border-neutral-50 flex flex-col gap-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-neutral-500">Ngày làm trong tháng:</span>
                  <span className="text-lg font-bold text-blue-600">{workedCount} ngày</span>
                </div>
                
                {/* Legend */}
                <div className="grid grid-cols-2 gap-y-2 gap-x-4 mt-1">
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-tight text-neutral-400">
                    <div className="w-2.5 h-2.5 rounded-full bg-blue-600" /> 9h Thường
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-tight text-neutral-400">
                    <div className="w-2.5 h-2.5 rounded-full bg-indigo-600" /> 11.5h Thường
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-tight text-neutral-400">
                    <div className="w-2.5 h-2.5 rounded-full bg-orange-500" /> 9h CN
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-tight text-neutral-400">
                    <div className="w-2.5 h-2.5 rounded-full bg-purple-600" /> 11.5h CN
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-tight text-neutral-400">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-500" /> Ngày nghỉ
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-neutral-100 dark:bg-neutral-700/50 text-xs text-neutral-500 flex items-center gap-2">
                  <Info size={14} />
                  <span>Chọn ngày trên lịch để nhập giờ làm</span>
                </div>
              </div>
            </div>
          </motion.section>

          {/* Middle Column: Allowance Settings */}
          <motion.section 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className={`xl:col-span-1 p-6 rounded-3xl shadow-sm border h-fit ${isDarkMode ? 'bg-neutral-800 border-neutral-700' : 'bg-white border-neutral-100'}`}
          >
            <h2 className="text-lg font-semibold flex items-center mb-6">
              <DollarSign className="mr-2 text-blue-600" size={20} />
              Cài đặt phụ cấp
            </h2>
            
            <div className={`p-5 rounded-3xl space-y-4 border ${isDarkMode ? 'bg-blue-900/20 border-blue-800/30' : 'bg-blue-50 border-blue-100'}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Info className="text-blue-500" size={18} />
                  <span className={`text-sm font-bold ${isDarkMode ? 'text-blue-300' : 'text-blue-800'}`}>Phụ cấp cố định</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={includeAllowance} 
                    onChange={(e) => setIncludeAllowance(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className={`w-11 h-6 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600 ${isDarkMode ? 'bg-neutral-600' : 'bg-neutral-200'}`}></div>
                </label>
              </div>
              
              <div className={`relative transition-opacity duration-300 ${includeAllowance ? 'opacity-100' : 'opacity-50 pointer-events-none'}`}>
                <input
                  type="text"
                  value={allowanceAmount}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || /^[0-9]*$/.test(val)) {
                      setAllowanceAmount(val);
                    }
                  }}
                  placeholder="Nhập số tiền..."
                  className={`w-full px-4 py-2.5 rounded-xl border font-bold text-lg transition-all outline-none ${isDarkMode ? 'bg-neutral-800 border-neutral-700 text-blue-400' : 'bg-white border-blue-200 text-blue-600'}`}
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-blue-400 font-mono">VNĐ</span>
              </div>
            </div>
          </motion.section>

          {/* Right Column: Results */}
          <motion.section 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="xl:col-span-1 space-y-6"
          >
            <div className={`p-6 rounded-3xl shadow-sm border ${isDarkMode ? 'bg-neutral-800 border-neutral-700' : 'bg-white border-neutral-100'}`}>
              <h2 className="text-lg font-semibold mb-6 flex items-center">
                <DollarSign className="mr-2 text-green-600" size={20} />
                Chi tiết thu nhập
              </h2>
              <div className="space-y-4">
                {[
                  { label: 'Tiền Hành chính', value: monthlyTotals.t_hc },
                  { label: 'Tiền Phụ cấp đêm', value: monthlyTotals.t_pcd },
                  { label: 'Tiền Tăng ca', value: monthlyTotals.t_tc },
                  { label: 'Tiền TC thêm ngày', value: monthlyTotals.t_tcnt, visible: shift === 'day' },
                  { label: 'Tiền Tăng ca đêm (200%)', value: monthlyTotals.t_tcd },
                  { label: 'Tiền TC Chủ Nhật (270%)', value: monthlyTotals.t_300 },
                  { label: 'Phụ cấp cố định', value: monthlyTotals.currentAllowance, isFixed: true, active: includeAllowance, visible: includeAllowance },
                ].filter(item => item.visible !== false).map((item, index) => (
                  <div key={index} className={`flex justify-between items-center py-2 border-bottom last:border-0 ${isDarkMode ? 'border-neutral-700' : 'border-neutral-50'} ${item.active === false ? 'opacity-30' : ''}`}>
                    <span className={isDarkMode ? 'text-neutral-400' : 'text-neutral-600'}>{item.label}</span>
                    <span className={`font-mono font-medium ${item.isFixed ? 'text-blue-500' : isDarkMode ? 'text-white' : 'text-neutral-900'}`}>
                      {formatCurrency(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <motion.div 
              layout
              className="bg-blue-600 p-8 rounded-3xl shadow-lg shadow-blue-200 text-white relative overflow-hidden"
            >
              <div className="relative z-10">
                <p className="text-blue-100 text-sm font-medium uppercase tracking-wider mb-2">Tổng lương tháng {format(currentMonth, 'MM')}</p>
                <AnimatePresence mode="wait">
                  <motion.h3 
                    key={monthlyTotals.finalTotal}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="text-4xl font-bold tracking-tight"
                  >
                    {formatCurrency(monthlyTotals.finalTotal)}
                  </motion.h3>
                </AnimatePresence>
              </div>
              <div className="absolute -right-8 -bottom-8 opacity-10">
                <DollarSign size={160} />
              </div>
            </motion.div>
          </motion.section>
        </div>

        <footer className="mt-12 text-center text-neutral-400 text-sm">
          <p>© 2026 Công Cụ Tính Lương Tự Động • Dữ liệu lịch được lưu cục bộ</p>
        </footer>
      </div>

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
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className={`relative w-full max-w-md p-6 rounded-3xl shadow-2xl border ${isDarkMode ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-100'}`}
            >
              <button 
                onClick={() => setIsModalOpen(false)}
                className="absolute top-4 right-4 p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors"
              >
                <X size={20} />
              </button>

              <div className="mb-6">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <CalendarIcon className="text-blue-600" size={24} />
                  Ngày {format(parseISO(selectedDate), 'dd/MM/yyyy')}
                </h3>
              </div>

              {modalStep === 'choice' ? (
                <div className="space-y-4">
                  <p className={`text-sm ${isDarkMode ? 'text-neutral-400' : 'text-neutral-500'}`}>Bạn muốn đánh dấu ngày này là:</p>
                  <div className="grid grid-cols-2 gap-4">
                    <button 
                      onClick={() => setDayStatus('work')}
                      className="flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-blue-100 bg-blue-50 hover:bg-blue-100 transition-all text-blue-700 font-bold group"
                    >
                      <div className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-200 group-hover:scale-110 transition-transform">
                        <CheckCircle2 size={24} />
                      </div>
                      Đi làm
                    </button>
                    <button 
                      onClick={() => setDayStatus('off')}
                      className="flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-red-100 bg-red-50 hover:bg-red-100 transition-all text-red-700 font-bold group"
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
                            onClick={() => applyPreset('cn_11.5h')}
                            className={`p-3 rounded-xl border text-sm font-bold transition-all ${isDarkMode ? 'bg-neutral-800 border-neutral-700 hover:bg-neutral-700' : 'bg-neutral-50 border-neutral-200 hover:bg-neutral-100'}`}
                          >
                            Làm CN 11,5h
                          </button>
                          <button 
                            onClick={() => applyPreset('cn_9h')}
                            className={`p-3 rounded-xl border text-sm font-bold transition-all ${isDarkMode ? 'bg-neutral-800 border-neutral-700 hover:bg-neutral-700' : 'bg-neutral-50 border-neutral-200 hover:bg-neutral-100'}`}
                          >
                            Làm CN 9h
                          </button>
                        </>
                      ) : (
                        <>
                          <button 
                            onClick={() => applyPreset('9h')}
                            className={`p-3 rounded-xl border text-sm font-bold transition-all ${isDarkMode ? 'bg-neutral-800 border-neutral-700 hover:bg-neutral-700' : 'bg-neutral-50 border-neutral-200 hover:bg-neutral-100'}`}
                          >
                            Làm 9h
                          </button>
                          <button 
                            onClick={() => applyPreset('11.5h')}
                            className={`p-3 rounded-xl border text-sm font-bold transition-all ${isDarkMode ? 'bg-neutral-800 border-neutral-700 hover:bg-neutral-700' : 'bg-neutral-50 border-neutral-200 hover:bg-neutral-100'}`}
                          >
                            Làm 11,5h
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
                            id={field.id}
                            name={field.id}
                            value={currentDayData[field.id as keyof HoursState] as string}
                            onChange={handleInputChange}
                            placeholder="0"
                            className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none ${isDarkMode ? 'bg-neutral-800 border-neutral-700 text-white' : 'bg-neutral-50 border-neutral-200 text-neutral-900'}`}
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
                      className="flex-[2] py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-lg shadow-blue-200 transition-all"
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
    </div>
  );
}
