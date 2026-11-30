// ================================================================
// Dashboard.jsx — Main Application Shell
// ================================================================
//
// ARCHITECTURE OVERVIEW
// ─────────────────────
// This is the single-page React application for the Budget Master
// personal finance tracker. All views (Dashboard, Expenses, Income,
// Accounts, etc.) are rendered inside this one component.
//
// FILE STRUCTURE (inside this file)
// ──────────────────────────────────
//  1. IMPORTS           — React, Lucide icons, Recharts
//  2. THEME CONSTANTS   — Dark/light color palettes (THEMES object)
//  3. CURRENCY DATA     — All world currencies + exchange rates
//  4. BANK DATA         — Sri Lanka & UAE bank / branch name lists
//  5. CATEGORY DATA     — Expense & income categories with sub-categories
//  6. HELPER FUNCTIONS  — convertCurrency, formatCurrency, etc.
//  7. DASHBOARD COMPONENT
//     a. STATE VARIABLES   — All useState hooks grouped by feature
//     b. EFFECTS           — Data fetching, localStorage sync
//     c. EVENT HANDLERS    — CRUD for expenses, incomes, bank accounts
//     d. COMPUTED VALUES   — Derived totals, donut data, active currencies
//     e. RENDER HELPERS    — Sub-render functions for multi-currency displays
//     f. MAIN JSX RETURN   — Sidebar + main content area
//        i.  Sidebar
//        ii. Dashboard page
//        iii.Expenses page
//        iv. Income page
//        v.  Accounts (Bank Details) page
//        vi. Modals (Add Expense/Income, Bank, Currency Manager, etc.)
//
// RELATED EXTRACTED FILES (refactored constants & utils):
//   src/constants/themes.js      — THEMES object (dark/light palettes)
//   src/constants/currencies.js  — ALL_CURRENCIES + EXCHANGE_RATES
//   src/constants/banks.js       — SRI_LANKA_BANKS, UAE_BANKS, branches
//   src/constants/categories.js  — INCOME_CATEGORIES, AVAILABLE_ICONS
//   src/utils/currencyUtils.js   — convertCurrency, formatCurrency, etc.
//   src/utils/chartUtils.js      — buildDonutData, sumByCurrency, etc.
//   src/utils/dataSync.js        — syncExpenses, syncIncomes, fetchExpenses
//
// NOTE: The constants above are still inlined here for a single-file
//       build. To use the extracted files, replace the inline blocks
//       with import statements from the paths above.
// ================================================================

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { BudgetService } from '../models/BudgetService';
import userProfileImg from '../assets/user_profile.jpg';
import {
  Wallet,
  ShoppingCart,
  ShoppingBag,
  Home,
  Umbrella,
  Fuel,
  Star,
  TrendingDown,
  Search,
  Moon,
  Sun,
  Bell,
  Lightbulb,
  LayoutDashboard,
  CircleDollarSign,
  Landmark,
  Calendar,
  Folder,
  Menu,
  Presentation,
  User,
  AlertTriangle,
  Clock,
  CheckCircle2,
  X,
  RefreshCw,
  Cloud,
  CloudOff,
} from 'lucide-react';

// Modular Layouts, Views, and Modals
import { Sidebar } from './layout/Sidebar';
import { DashboardView } from './views/DashboardView';
import { ExpensesView } from './views/ExpensesView';
import { IncomeView } from './views/IncomeView';
import { AccountsView } from './views/AccountsView';
import { BudgetView } from './views/BudgetView';
import { BillsView } from './views/BillsView';
import { ReportsView } from './views/ReportsView';
import {
  DEFAULT_BILLS,
  normalizeBudgetCategories,
  getBillAmountForPeriodKey,
  resolveItemAmountForPeriod,
  resolveCategoryTotalForPeriod,
} from '../utils/budgetUtils';
import { TransactionModal } from './modals/TransactionModal';
import { BankModal } from './modals/BankModal';
import { CurrencyManagerModal } from './modals/CurrencyManagerModal';
import { CategoryManagerModal } from './modals/CategoryManagerModal';
import { ProfileModal } from './modals/ProfileModal';
import { TransferModal } from './modals/TransferModal';
import { Login } from './Login';


// ================================================================
// §2. EXTERNAL CONSTANTS & UTILITIES
// ================================================================
import { THEMES } from '../constants/themes';
import { ALL_CURRENCIES } from '../constants/currencies';
import { INCOME_CATEGORIES, AVAILABLE_ICONS, ALL_MONTHS } from '../constants/categories';
import { fetchExpenses, fetchIncomes, fetchBankAccounts, fetchCurrencies, fetchSettings, syncExpenses, syncIncomes, syncBankAccounts, syncCurrencies, syncSettings } from '../utils/dataSync';
import { getTodayDateString, formatCurrency, convertCurrency } from '../utils/currencyUtils';
import { supabase, hasSupabase } from '../utils/supabaseClient';





const INITIAL_CATEGORIES = [
  { id: 'cat-food', name: 'Food', icon: ShoppingCart, subCategories: [] },
  { id: 'cat-ai', name: 'AI', icon: Lightbulb, subCategories: [] },
  { id: 'cat-transportation', name: 'Transportation', icon: Fuel, subCategories: [
    { id: 'sub-bus', name: 'Bus', icon: Fuel },
    { id: 'sub-taxi', name: 'Taxi', icon: Fuel },
    { id: 'sub-car', name: 'Car', icon: Fuel },
  ]},
  { id: 'cat-shopping', name: 'Shopping', icon: ShoppingBag, subCategories: [
    { id: 'sub-appliances', name: 'Appliances', icon: ShoppingBag },
    { id: 'sub-furniture', name: 'Furniture', icon: ShoppingBag },
    { id: 'sub-kitchen', name: 'Kitchen', icon: ShoppingBag },
    { id: 'sub-toiletries', name: 'Toiletries', icon: ShoppingBag },
    { id: 'sub-cloth', name: 'Cloth', icon: ShoppingBag },
  ]},
  { id: 'cat-emergency-fund', name: 'Emergency Fund', icon: Umbrella, subCategories: [] },
  { id: 'cat-give', name: 'Give', icon: Star, subCategories: [
    { id: 'sub-tithe', name: 'Tithe', icon: Star },
    { id: 'sub-donation', name: 'Donation', icon: Star },
    { id: 'sub-family', name: 'Family', icon: Star },
    { id: 'sub-naomi', name: 'Naomi', icon: Star },
  ]},
  { id: 'cat-mobile', name: 'Mobile', icon: Lightbulb, subCategories: [] },
  { id: 'cat-investment', name: 'Investment', icon: CircleDollarSign, subCategories: [] },
  { id: 'cat-loan', name: 'Loan', icon: Landmark, subCategories: [
    { id: 'sub-dib-loan', name: 'DIB Loan', icon: Landmark },
    { id: 'sub-endb-card', name: 'ENDB CARD', icon: Landmark },
    { id: 'sub-dib-card', name: 'DIB CARD', icon: Landmark },
  ]},
  { id: 'cat-house-rent', name: 'House Rent', icon: Home, subCategories: [] },
  { id: 'cat-medical', name: 'Medical', icon: Umbrella, subCategories: [] },
  { id: 'cat-misc-other', name: 'Misc/Other', icon: Star, subCategories: [] },
];

// ================================================================
// §7. DASHBOARD COMPONENT
// ================================================================
// The main React component that powers the entire app.
// All pages are rendered as conditional blocks inside this component.
// ================================================================
const Dashboard = () => {
  // ── Date/Period helpers ────────────────────────────────────────
  const currentYearNum  = new Date().getFullYear();
  const currentYearStr  = currentYearNum.toString();
  const currentMonthStr = ALL_MONTHS[new Date().getMonth()];
  const getRollingYears = () => {
    const y = new Date().getFullYear();
    return [y - 1, y, y + 1, y + 2, y + 3].map(String);
  };

  // ── §7a: STATE VARIABLES ─────────────────────────────────────

  // UI State — sidebar toggle, active page, dark/light mode
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeMenu,  setActiveMenu]  = useState('Dashboard');
  const [isDarkMode,  setIsDarkMode]  = useState(true);

  // Authentication State
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    if (hasSupabase()) return false;
    return sessionStorage.getItem('isLoggedIn') === 'true';
  });
  const [currentUser, setCurrentUser] = useState(null);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [dismissedNotifications, setDismissedNotifications] = useState([]);

  useEffect(() => {
    if (!hasSupabase() || !supabase) return;
    supabase.auth.getSession().then(({ data: { session } }) => {
      setIsLoggedIn(Boolean(session));
      setCurrentUser(session?.user || null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(Boolean(session));
      setCurrentUser(session?.user || null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    if (hasSupabase() && supabase) {
      await supabase.auth.signOut();
    }
    sessionStorage.removeItem('isLoggedIn');
    setIsLoggedIn(false);
    setCurrentUser(null);
    setIsDataLoaded(false);
    setProfileDropdownOpen(false);
  };

  // Date/Period selectors — used to filter expenses & incomes by month/year/day
  const [years,         setYears]         = useState(() => getRollingYears());
  const [selectedYear,  setSelectedYear]  = useState(currentYearStr);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [selectedDay,   setSelectedDay]   = useState('Full Month');

  // Expenses — raw list + which one is being edited (null = adding new)
  const [expenses,         setExpenses]         = useState([]);
  const [editingExpenseId, setEditingExpenseId] = useState(null);

  // Incomes list + whether the current modal is for 'expense' or 'income'
  const [incomes,   setIncomes]   = useState([]);
  const [formType,  setFormType]  = useState('expense'); // 'expense' | 'income'

  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'syncing' | 'synced' | 'error'
  const [syncError, setSyncError] = useState('');
  const isHydratingRef = useRef(false);

  // ── §7b: LIVE SUPABASE SYNC HELPERS ───────────────────────────
  const runSync = useCallback(async (syncFn) => {
    setSyncStatus('syncing');
    setSyncError('');
    try {
      await syncFn();
      setSyncStatus('synced');
    } catch (err) {
      console.error('[Supabase Sync Error]', err);
      setSyncStatus('error');
      setSyncError(err?.message || 'Sync failed');
    }
  }, []);

  const syncExpensesToDatabase = useCallback(async (updatedExpenses) => {
    await runSync(() => syncExpenses(updatedExpenses));
  }, [runSync]);

  const syncIncomesToDatabase = useCallback(async (updatedIncomes) => {
    await runSync(() => syncIncomes(updatedIncomes));
  }, [runSync]);

  // Add / Edit Expense+Income modal — open/close flag
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);



  // Currency Manager modal — lets the user add/remove currencies
  const [isCurrencyManagerOpen,    setIsCurrencyManagerOpen]    = useState(false);
  const [selectedCurrencyToAdd,    setSelectedCurrencyToAdd]    = useState('USD');
  // Active currency list (synced live with Supabase)
  // Default includes AED as the primary currency
  const [currencies, setCurrencies] = useState(() => [
    { code: 'USD', name: 'United States Dollar (USD)', symbol: '$' },
    { code: 'GBP', name: 'British Pound (GBP)', symbol: '£' },
    { code: 'EUR', name: 'Euro (EUR)', symbol: '€' },
    { code: 'JPY', name: 'Japanese Yen (JPY)', symbol: '¥' },
    { code: 'CAD', name: 'Canadian Dollar (CAD)', symbol: 'C$' },
    { code: 'AUD', name: 'Australian Dollar (AUD)', symbol: 'A$' },
    { code: 'AED', name: 'Default', symbol: 'AED', isDefault: true },
    { code: 'LKR', name: 'Sri Lankan Rupee (LKR)', symbol: 'LKR' }
  ]);

  // Persist currencies immediately to Supabase whenever the list changes
  useEffect(() => {
    if (!isDataLoaded || isHydratingRef.current) return;
    runSync(() => syncCurrencies(currencies));
  }, [currencies, isDataLoaded, runSync]);

  // Bank Accounts — persisted live to Supabase
  const [bankAccounts, setBankAccounts] = useState([]);

  // Persist bank accounts immediately to Supabase whenever the list changes
  useEffect(() => {
    if (!isDataLoaded || isHydratingRef.current) return;
    runSync(() => syncBankAccounts(bankAccounts));
  }, [bankAccounts, isDataLoaded, runSync]);

  // Bank Account MODAL state — open/close + which record is being edited
  const [isBankModalOpen,      setIsBankModalOpen]      = useState(false);
  const [editingBankAccountId, setEditingBankAccountId] = useState(null);
  const [isTransferModalOpen,  setIsTransferModalOpen]  = useState(false);
  const [transferFromId,       setTransferFromId]       = useState('');

  
  // Custom user-added items for the bank modal dropdowns (synced live with Supabase)
  const [customBanks, setCustomBanks] = useState([]);

  const [customAccountTypes, setCustomAccountTypes] = useState([]);

  const [customBranches, setCustomBranches] = useState([]);

  const [plannedBudget, setPlannedBudget] = useState({ income: 0, expenses: 0 });

  const [bills, setBills] = useState(DEFAULT_BILLS);

  const [recurringIncomes, setRecurringIncomes] = useState([]);

  const hydrateIncomeCategories = (rawList) => {
    if (!Array.isArray(rawList) || rawList.length === 0) return INCOME_CATEGORIES;
    return rawList.map(cat => {
      const defaultCat = INCOME_CATEGORIES.find(c => c.id === cat.id || c.name.toLowerCase() === cat.name?.toLowerCase());
      const matchedIcon = AVAILABLE_ICONS.find(i => i.name === cat.iconName)?.icon;
      const parentIcon = matchedIcon || defaultCat?.icon || Wallet;
      const rawSubs = Array.isArray(cat.subCategories) ? cat.subCategories : [];
      return {
        id: cat.id || Date.now().toString(),
        name: cat.name || 'Other',
        icon: parentIcon,
        subCategories: rawSubs.map(sub => {
          const defaultSub = defaultCat?.subCategories?.find(s => s.id === sub.id || s.name.toLowerCase() === sub.name?.toLowerCase());
          const subIcon = AVAILABLE_ICONS.find(i => i.name === sub.iconName)?.icon;
          return {
            id: sub.id || Date.now().toString(),
            name: sub.name || 'General',
            icon: subIcon || defaultSub?.icon || parentIcon,
          };
        }),
      };
    });
  };

  const serializeIncomeCategories = (list) =>
    (list || []).map(cat => ({
      id: cat.id,
      name: cat.name,
      iconName: AVAILABLE_ICONS.find(i => i.icon === cat.icon)?.name || '',
      subCategories: (cat.subCategories || []).map(sub => ({
        id: sub.id,
        name: sub.name,
        iconName: AVAILABLE_ICONS.find(i => i.icon === sub.icon)?.name || '',
      })),
    }));

  const [incomeCategories, setIncomeCategories] = useState(() => hydrateIncomeCategories([]));

  const [userProfile, setUserProfile] = useState({ nickname: '', avatarUrl: '' });

  const [bankTransfers, setBankTransfers] = useState([]);

  // Persist all custom bank lists, planning budget, bills, recurring incomes, income categories, user profile, and transfers immediately to Supabase
  useEffect(() => {
    if (!isDataLoaded || isHydratingRef.current) return;
    runSync(() => syncSettings({
      customBanks,
      customAccountTypes,
      customBranches,
      plannedBudget,
      bills,
      recurringIncomes,
      incomeCategories: serializeIncomeCategories(incomeCategories),
      userProfile,
      bankTransfers,
    }));
  }, [customBanks, customAccountTypes, customBranches, plannedBudget, bills, recurringIncomes, incomeCategories, userProfile, bankTransfers, isDataLoaded, runSync]);



  // Category manager state — for the modal that lets users add/edit/delete categories (expense or income)
  const [categoryManagerTarget,   setCategoryManagerTarget]   = useState('expense');
  const [isCategoriesManagerOpen, setIsCategoriesManagerOpen] = useState(false);
  const [isAddCategoryOpen,       setIsAddCategoryOpen]       = useState(false);
  const [newCategoryName,         setNewCategoryName]         = useState('');
  const [newCategoryIcon,         setNewCategoryIcon]         = useState(Star);
  const [isEditCategoryOpen,      setIsEditCategoryOpen]      = useState(false);
  const [editingCategory,         setEditingCategory]         = useState(null);
  const [editCategoryName,        setEditCategoryName]        = useState('');
  const [editCategoryIcon,        setEditCategoryIcon]        = useState(Star);

  // Sub-category manager state — nested under a parent category
  const [isSubCategoriesManagerOpen, setIsSubCategoriesManagerOpen] = useState(false);
  const [activeParentCategory,       setActiveParentCategory]       = useState(null);
  const [isAddSubCategoryOpen,       setIsAddSubCategoryOpen]       = useState(false);
  const [newSubCategoryName,         setNewSubCategoryName]         = useState('');
  const [newSubCategoryIcon,         setNewSubCategoryIcon]         = useState(Star);
  const [isEditSubCategoryOpen,      setIsEditSubCategoryOpen]      = useState(false);
  const [editingSubCategory,         setEditingSubCategory]         = useState(null);
  const [editSubCategoryName,        setEditSubCategoryName]        = useState('');
  const [editSubCategoryIcon,        setEditSubCategoryIcon]        = useState(Star);

  // Expense categories — derived from the Budget area category list so updates sync automatically
  const categories = useMemo(() => {
    const budgetCats = normalizeBudgetCategories(plannedBudget?.categories);
    return budgetCats.map(bCat => {
      const initialCat = INITIAL_CATEGORIES.find(
        c => c.id === bCat.id || c.name.toLowerCase() === bCat.name.toLowerCase()
      );
      const parentIcon = initialCat?.icon || Star;
      return {
        id: bCat.id,
        name: bCat.name,
        icon: parentIcon,
        subCategories: (bCat.subCategories || []).map(sub => {
          const initialSub = initialCat?.subCategories?.find(
            s => s.id === sub.id || s.name.toLowerCase() === sub.name.toLowerCase()
          );
          return {
            id: sub.id,
            name: sub.name,
            icon: initialSub?.icon || parentIcon,
          };
        }),
      };
    });
  }, [plannedBudget]);

  const setCategories = (updater) => {
    setPlannedBudget(prev => {
      const currentList = normalizeBudgetCategories(prev?.categories);
      const nextList = typeof updater === 'function' ? updater(currentList) : updater;
      return { ...prev, categories: nextList };
    });
  };

  // ── §7b: COMPONENT-LEVEL HELPERS ────────────────────────────

  /**
   * getIconForCategory
   * Returns the Lucide icon component for a given category name.
   * Checks expense categories first, then income categories.
   * Falls back to the Wallet icon if no match is found.
   */
  const getIconForCategory = (catName) => {
    const foundExpense = categories.find(c => c.name.toLowerCase() === catName?.toLowerCase());
    if (foundExpense) return foundExpense.icon;
    const foundIncome = incomeCategories.find(c => c.name.toLowerCase() === catName?.toLowerCase());
    return foundIncome ? foundIncome.icon : Wallet;
  };

  // Fetch all data directly from Supabase (live server — no localStorage)
  const loadAll = useCallback(async () => {
    if (!isLoggedIn) return;
    isHydratingRef.current = true;
    await Promise.resolve();
    setSyncStatus('syncing');
    setSyncError('');
    try {
      const getIcon = (catName) => {
        const foundExpense = INITIAL_CATEGORIES.find(c => c.name.toLowerCase() === catName?.toLowerCase());
        if (foundExpense) return foundExpense.icon;
        const foundIncome = INCOME_CATEGORIES.find(c => c.name.toLowerCase() === catName?.toLowerCase());
        return foundIncome ? foundIncome.icon : Wallet;
      };

      // 1. Expenses
      const expData = await fetchExpenses();
      const hydratedExp = (expData || []).map(exp => ({ ...exp, icon: getIcon(exp.category) }));
      setExpenses(hydratedExp);
      // 2. Incomes
      const incData = await fetchIncomes();
      const hydratedInc = (incData || []).map(inc => ({ ...inc, icon: getIcon(inc.category) }));
      setIncomes(hydratedInc);

      const uniqueYears = Array.from(new Set([
        ...getRollingYears(),
        ...hydratedExp.map(e => e.date?.split('-')[0]),
        ...hydratedInc.map(i => i.date?.split('-')[0]),
      ].filter(Boolean)));
      setYears(uniqueYears.sort((a, b) => Number(a) - Number(b)));

      // 3. Bank Accounts
      const bankData = await fetchBankAccounts();
      if (bankData !== null) {
        setBankAccounts((bankData || []).map(b => {
          if (b.accountType !== 'Credit Card') {
            return {
              ...b,
              accountNumbers: Array.isArray(b.accountNumbers) && b.accountNumbers.length > 0 ? b.accountNumbers : [''],
              balances: Array.isArray(b.balances) && b.balances.length > 0 ? b.balances : [parseFloat(b.balance) || 0],
            };
          }
          return b;
        }));
      }

      // 4. Currencies
      const currData = await fetchCurrencies();
      if (currData !== null && currData.length > 0) {
        setCurrencies(currData);
      }

      // 5. App Settings
      const settingsData = await fetchSettings();
      if (settingsData) {
        if (Array.isArray(settingsData.customBanks)) setCustomBanks(settingsData.customBanks);
        if (Array.isArray(settingsData.customAccountTypes)) setCustomAccountTypes(settingsData.customAccountTypes);
        if (Array.isArray(settingsData.customBranches)) setCustomBranches(settingsData.customBranches);
        if (settingsData.plannedBudget && typeof settingsData.plannedBudget === 'object') {
          setPlannedBudget({
            income: parseFloat(settingsData.plannedBudget.income) || 0,
            expenses: parseFloat(settingsData.plannedBudget.expenses) || 0,
            categories: Array.isArray(settingsData.plannedBudget.categories) ? settingsData.plannedBudget.categories : undefined,
          });
        }
        if (Array.isArray(settingsData.bills) && settingsData.bills.length > 0) {
          setBills(settingsData.bills);
        }
        if (Array.isArray(settingsData.recurringIncomes)) {
          setRecurringIncomes(settingsData.recurringIncomes);
        }
        if (Array.isArray(settingsData.incomeCategories) && settingsData.incomeCategories.length > 0) {
          setIncomeCategories(hydrateIncomeCategories(settingsData.incomeCategories));
        }
        if (settingsData.userProfile && typeof settingsData.userProfile === 'object') {
          setUserProfile({
            nickname: settingsData.userProfile.nickname || '',
            avatarUrl: settingsData.userProfile.avatarUrl || '',
          });
        }
        if (Array.isArray(settingsData.bankTransfers)) {
          setBankTransfers(settingsData.bankTransfers);
        }
      }
      setIsDataLoaded(true);
      setSyncStatus('synced');
    } catch (err) {
      console.error('[Supabase Load Error]', err);
      setSyncStatus('error');
      setSyncError(err?.message || 'Failed to load data from Supabase');
    } finally {
      setTimeout(() => {
        isHydratingRef.current = false;
      }, 0);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    if (!isLoggedIn) return;
    const timer = setTimeout(() => {
      loadAll();
    }, 0);
    return () => clearTimeout(timer);
  }, [isLoggedIn, loadAll]);

  // Auto-refresh from Supabase when returning to the browser tab
  useEffect(() => {
    if (!isLoggedIn) return;
    const handleFocus = () => {
      loadAll();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [isLoggedIn, loadAll]);

  const budgetService = new BudgetService(expenses, incomes, bankAccounts);





  // ── §7c: COMPUTED FILTERED DATA ──────────────────────────────
  // These collections re-compute whenever expenses/incomes or the selected
  // year/month change. All charts and tables read from these.

  // Only expenses that match the currently selected year + month + day
  const filteredExpenses = budgetService.expensesCollection.filterByPeriod(selectedYear, selectedMonth, ALL_MONTHS, selectedDay);

  // Only incomes that match the currently selected year + month + day
  const filteredIncomes = budgetService.incomesCollection.filterByPeriod(selectedYear, selectedMonth, ALL_MONTHS, selectedDay);

  // Calculate previous month's/year's stats for trend comparisons
  const currentMonthIdx = ALL_MONTHS.indexOf(selectedMonth);
  let prevMonthIdx = currentMonthIdx - 1;
  let prevYear = parseInt(selectedYear, 10);
  if (selectedMonth === 'Full Year') {
    prevYear -= 1;
  } else if (prevMonthIdx < 0) {
    prevMonthIdx = 11;
    prevYear -= 1;
  }
  const prevMonthName = prevMonthIdx >= 0 ? ALL_MONTHS[prevMonthIdx] : null;
  const prevYearStr = prevYear.toString();

  const prevExpenses = budgetService.expensesCollection
    .filterByPeriod(prevYearStr, prevMonthName || 'Full Year', ALL_MONTHS);

  const prevIncomes = budgetService.incomesCollection
    .filterByPeriod(prevYearStr, prevMonthName || 'Full Year', ALL_MONTHS);



  // ── §7d: EVENT HANDLERS ──────────────────────────────────────
  // All CRUD operations for expenses, incomes, and bank accounts.

  // ─── Bank Account Handlers ────────────────────────────────────

  /**
   * handleSaveBankAccount
   * Validates and saves a new or edited bank account to state.
   * Handles both Credit Card (limit/remainingLimit) and
   * Savings/Current (multiple account numbers + balances).
   */
  const handleSaveBankAccount = (bankAccountData) => {
    try {
      budgetService.saveBankAccount(editingBankAccountId, bankAccountData);
      setBankAccounts(budgetService.bankAccounts.map(b => b.toJSON()));
      setIsBankModalOpen(false);
      setEditingBankAccountId(null);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleEditBankAccount = (account) => {
    setEditingBankAccountId(account.id);
    setIsBankModalOpen(true);
  };

  /**
   * handleDeleteBankAccount
   * Shows a warning dialog before permanently deleting a bank account.
   */
  const handleDeleteBankAccount = (id) => {
    const confirm = window.confirm('⚠️ WARNING: Are you sure you want to delete this bank account? This action cannot be undone.');
    if (confirm) {
      budgetService.deleteBankAccount(id);
      setBankAccounts(budgetService.bankAccounts.map(b => b.toJSON()));
    }
  };

  // ─── Expense / Income Handlers ────────────────────────────────

  /**
   * handleSaveExpense
   * Validates form, formats the bankName with account details appended,
   * then adds a new or updates an existing expense/income in the list.
   * Syncs to localStorage + backend API via syncExpensesToDatabase.
   */
  const handleSaveExpense = (transactionData) => {
    try {
      budgetService.saveTransaction(formType, editingExpenseId, {
        ...transactionData,
        icon: getIconForCategory(transactionData.category)
      });
      const updatedExpenses = budgetService.expenses.map(e => e.toJSON());
      const updatedIncomes = budgetService.incomes.map(i => i.toJSON());
      setExpenses(updatedExpenses);
      setIncomes(updatedIncomes);
      if (formType === 'expense') {
        syncExpensesToDatabase(updatedExpenses);
      } else {
        syncIncomesToDatabase(updatedIncomes);
      }
      setIsAddExpenseOpen(false);
      setEditingExpenseId(null);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleEditExpense = (exp) => {
    setFormType('expense');
    setEditingExpenseId(exp.id);
    setIsAddExpenseOpen(true);
  };

  const handleEditIncome = (inc) => {
    setFormType('income');
    setEditingExpenseId(inc.id);
    setIsAddExpenseOpen(true);
  };

  const handleDeleteExpense = (id) => {
    const confirm = window.confirm("Are you sure you want to delete this expense?");
    if (confirm) {
      budgetService.deleteTransaction('expense', id);
      const updated = budgetService.expenses.map(e => e.toJSON());
      setExpenses(updated);
      syncExpensesToDatabase(updated);
    }
  };

  const handleDeleteIncome = (id) => {
    const confirm = window.confirm("Are you sure you want to delete this income?");
    if (confirm) {
      budgetService.deleteTransaction('income', id);
      const updated = budgetService.incomes.map(i => i.toJSON());
      setIncomes(updated);
      syncIncomesToDatabase(updated);
    }
  };

  const resolveAccountForPayment = (bankAccountStr) => {
    if (!bankAccountStr || bankAccountStr === 'Cash') {
      return { account: 'Cash', bankName: '' };
    }
    const matchedCard = computedBankAccounts.find(acc => {
      if (acc.accountType !== 'Credit Card') return false;
      let base = `${acc.bankName} (${acc.accountType}`;
      if (acc.branch) base += ` - ${acc.branch}`;
      return bankAccountStr.toLowerCase().startsWith(base.toLowerCase());
    });
    return {
      account: matchedCard ? 'Credit Card' : 'Bank Account',
      bankName: bankAccountStr,
    };
  };

  const handleRecordPaidExpense = ({ date, category, subCategory, amount, bankAccount, notes }) => {
    const { account, bankName } = resolveAccountForPayment(bankAccount);
    const saved = budgetService.saveTransaction('expense', null, {
      date,
      category,
      subCategory,
      amount,
      currency: currencyCode,
      account,
      bankName,
      notes,
      icon: getIconForCategory(category),
    });
    const updatedExpenses = budgetService.expenses.map(e => e.toJSON());
    setExpenses(updatedExpenses);
    syncExpensesToDatabase(updatedExpenses);
    return saved.id;
  };

  const handleRemovePaidExpense = (expenseId) => {
    if (!expenseId) return;
    budgetService.deleteTransaction('expense', expenseId);
    const updatedExpenses = budgetService.expenses.map(e => e.toJSON());
    setExpenses(updatedExpenses);
    syncExpensesToDatabase(updatedExpenses);
  };

  const handleRecordConfirmedIncome = ({ date, category, subCategory, amount, currency, bankAccount, notes }) => {
    const { account, bankName } = resolveAccountForPayment(bankAccount);
    const saved = budgetService.saveTransaction('income', null, {
      date,
      category,
      subCategory,
      amount,
      currency: currency || currencyCode,
      account,
      bankName,
      notes,
      icon: getIconForCategory(category),
    });
    const updatedIncomes = budgetService.incomes.map(i => i.toJSON());
    setIncomes(updatedIncomes);
    syncIncomesToDatabase(updatedIncomes);
    return saved.id;
  };

  const handleRemoveConfirmedIncome = (incomeId) => {
    if (!incomeId) return;
    budgetService.deleteTransaction('income', incomeId);
    const updatedIncomes = budgetService.incomes.map(i => i.toJSON());
    setIncomes(updatedIncomes);
    syncIncomesToDatabase(updatedIncomes);
  };

  const managedCategories = categoryManagerTarget === 'income' ? incomeCategories : categories;
  const setManagedCategories = categoryManagerTarget === 'income' ? setIncomeCategories : setCategories;

  const handleOpenCategoriesManager = (target = 'expense') => {
    setCategoryManagerTarget(target === 'income' ? 'income' : 'expense');
    setIsCategoriesManagerOpen(true);
  };

  const handleStartAddCategory = () => {
    setNewCategoryName('');
    setNewCategoryIcon(Star);
    setIsAddCategoryOpen(true);
  };

  const handleSaveNewCategory = () => {
    if (!newCategoryName || !newCategoryName.trim()) {
      alert('Please enter a valid category name.');
      return;
    }

    const name = newCategoryName.trim();

    if (managedCategories.some(c => c.name.toLowerCase() === name.toLowerCase())) {
      alert('This category name already exists!');
      return;
    }

    setManagedCategories([
      ...managedCategories,
      { id: Date.now().toString(), name, icon: newCategoryIcon, subCategories: [] }
    ]);

    setIsAddCategoryOpen(false);
  };

  const handleDeleteCategory = (id) => {
    const cat = managedCategories.find(c => c.id === id);
    if (cat) {
      const confirm = window.confirm(`Are you sure you want to delete the category "${cat.name}"?`);
      if (confirm) {
        setManagedCategories(managedCategories.filter(c => c.id !== id));
      }
    }
  };

  const handleStartEditCategory = (cat) => {
    setEditingCategory(cat);
    setEditCategoryName(cat.name);
    setEditCategoryIcon(cat.icon || Star);
    setIsEditCategoryOpen(true);
  };

  const handleSaveCategoryEdit = () => {
    if (!editCategoryName || !editCategoryName.trim()) {
      alert('Please enter a valid category name.');
      return;
    }

    const updatedName = editCategoryName.trim();

    if (managedCategories.some(c => c.id !== editingCategory.id && c.name.toLowerCase() === updatedName.toLowerCase())) {
      alert('This category name already exists!');
      return;
    }

    setManagedCategories(managedCategories.map(c => c.id === editingCategory.id ? {
      ...c,
      name: updatedName,
      icon: editCategoryIcon
    } : c));

    if (categoryManagerTarget === 'income') {
      const updatedList = incomes.map(inc => {
        if (inc.category === editingCategory.name) {
          return { ...inc, category: updatedName, icon: editCategoryIcon };
        }
        return inc;
      });
      setIncomes(updatedList);
      syncIncomesToDatabase(updatedList);
    } else {
      const updatedList = expenses.map(exp => {
        if (exp.category === editingCategory.name) {
          return {
            ...exp,
            category: updatedName,
            icon: editCategoryIcon
          };
        }
        return exp;
      });

      setExpenses(updatedList);
      syncExpensesToDatabase(updatedList);
    }

    setIsEditCategoryOpen(false);
    setEditingCategory(null);
  };

  const handleOpenSubCategoriesManager = (cat, target) => {
    if (target) {
      setCategoryManagerTarget(target === 'income' ? 'income' : 'expense');
    }
    setActiveParentCategory(cat);
    setIsSubCategoriesManagerOpen(true);
  };

  const handleDeleteSubCategory = (subId) => {
    const confirm = window.confirm("Are you sure you want to delete this subcategory?");
    if (confirm) {
      setManagedCategories(managedCategories.map(c => {
        if (c.id === activeParentCategory.id) {
          const updatedSubs = (c.subCategories || []).filter(s => s.id !== subId);
          setActiveParentCategory({ ...c, subCategories: updatedSubs });
          return { ...c, subCategories: updatedSubs };
        }
        return c;
      }));
    }
  };

  const handleStartAddSubCategory = () => {
    setNewSubCategoryName('');
    setNewSubCategoryIcon(activeParentCategory.icon || Star);
    setIsAddSubCategoryOpen(true);
  };

  const handleSaveNewSubCategory = () => {
    if (!newSubCategoryName || !newSubCategoryName.trim()) {
      alert("Please enter a valid subcategory name.");
      return;
    }
    const name = newSubCategoryName.trim();
    if (activeParentCategory.subCategories?.some(s => s.name.toLowerCase() === name.toLowerCase())) {
      alert("This subcategory already exists!");
      return;
    }

    const newSubObj = {
      id: Date.now().toString(),
      name,
      icon: newSubCategoryIcon
    };

    setManagedCategories(managedCategories.map(c => {
      if (c.id === activeParentCategory.id) {
        const updatedSubs = [...(c.subCategories || []), newSubObj];
        setActiveParentCategory({ ...c, subCategories: updatedSubs });
        return { ...c, subCategories: updatedSubs };
      }
      return c;
    }));

    setIsAddSubCategoryOpen(false);
  };

  const handleStartEditSubCategory = (sub) => {
    setEditingSubCategory(sub);
    setEditSubCategoryName(sub.name);
    setEditSubCategoryIcon(sub.icon || activeParentCategory.icon || Star);
    setIsEditSubCategoryOpen(true);
  };

  const handleSaveEditSubCategory = () => {
    if (!editSubCategoryName || !editSubCategoryName.trim()) {
      alert("Please enter a valid subcategory name.");
      return;
    }
    const updatedName = editSubCategoryName.trim();
    if (activeParentCategory.subCategories?.some(s => s.id !== editingSubCategory.id && s.name.toLowerCase() === updatedName.toLowerCase())) {
      alert("This subcategory name already exists!");
      return;
    }

    setManagedCategories(managedCategories.map(c => {
      if (c.id === activeParentCategory.id) {
        const updatedSubs = (c.subCategories || []).map(s => s.id === editingSubCategory.id ? {
          ...s,
          name: updatedName,
          icon: editSubCategoryIcon
        } : s);
        setActiveParentCategory({ ...c, subCategories: updatedSubs });
        return { ...c, subCategories: updatedSubs };
      }
      return c;
    }));

    if (categoryManagerTarget === 'income') {
      const updatedList = incomes.map(inc => {
        if (inc.category === activeParentCategory.name && inc.subCategory === editingSubCategory.name) {
          return { ...inc, subCategory: updatedName };
        }
        return inc;
      });
      setIncomes(updatedList);
      syncIncomesToDatabase(updatedList);
    } else {
      const updatedList = expenses.map(exp => {
        if (exp.category === activeParentCategory.name && exp.subCategory === editingSubCategory.name) {
          return {
            ...exp,
            subCategory: updatedName
          };
        }
        return exp;
      });

      setExpenses(updatedList);
      syncExpensesToDatabase(updatedList);
    }

    setIsEditSubCategoryOpen(false);
    setEditingSubCategory(null);
  };

  // ── §7e: COMPUTED VALUES ────────────────────────────────────────
  // Active color palette based on current dark/light mode toggle
  const COLORS = isDarkMode ? THEMES.dark : THEMES.light;

  // The "default" currency is the one marked isDefault in the currencies list
  const defaultCurrencyObj = currencies.find(c => c.isDefault)
    || currencies.find(c => c.code === 'AED')
    || currencies[0]
    || { code: 'AED', symbol: 'AED' };
  const currencyCode   = defaultCurrencyObj.code;

  const todayStr = getTodayDateString();

  const expensesSumByCurrency = filteredExpenses.sumByCurrency();
  const incomesSumByCurrency  = filteredIncomes.sumByCurrency();
  const computedBankAccounts = budgetService.getComputedBankAccounts(todayStr);
  const bankBalancesSumByCurrency = budgetService.sumBalancesByCurrency(todayStr);

  // Dashboard defaults to day-to-day cutoff when Full Month is selected, or filters to the specific selectedDay
  const dashboardFilteredExpenses = selectedDay === 'Full Month' ? filteredExpenses.filterUpToDate(todayStr) : filteredExpenses;
  const dashboardFilteredIncomes  = selectedDay === 'Full Month' ? filteredIncomes.filterUpToDate(todayStr) : filteredIncomes;
  const dashboardPrevExpenses     = prevExpenses.filterUpToDate(todayStr);
  const dashboardPrevIncomes      = prevIncomes.filterUpToDate(todayStr);

  const realizedIncomesCollection = budgetService.incomesCollection.filterUpToDate(todayStr);
  const realizedExpensesCollection = budgetService.expensesCollection.filterUpToDate(todayStr);
  const cashIncomesSumByCurrency = realizedIncomesCollection.filterCash().sumByCurrency();
  const cashExpensesSumByCurrency = realizedExpensesCollection.filterCash().sumByCurrency();

  // All currencies that have at least one non-zero transaction in the current period OR a non-zero bank/cash balance
  const activeCurrenciesForPeriod = Array.from(new Set([
    ...filteredIncomes.getUniqueCurrencies(),
    ...filteredExpenses.getUniqueCurrencies(),
    ...Object.keys(bankBalancesSumByCurrency),
    ...Object.keys(cashIncomesSumByCurrency),
    ...Object.keys(cashExpensesSumByCurrency),
  ])).filter(cur => 
    (incomesSumByCurrency[cur] || 0) !== 0 || 
    (expensesSumByCurrency[cur] || 0) !== 0 || 
    (bankBalancesSumByCurrency[cur] || 0) !== 0 ||
    ((cashIncomesSumByCurrency[cur] || 0) - (cashExpensesSumByCurrency[cur] || 0)) !== 0
  );

  // Fall back to the default currency if nothing has been entered yet
  const activeCurrencies = activeCurrenciesForPeriod.length > 0
    ? activeCurrenciesForPeriod
    : [currencyCode];

  // Calculate balances by currency: cash balance (all-time up to today cash income - cash expense) + bank details account balances (up to today)
  const balancesByCurrency = activeCurrencies.reduce((acc, cur) => {
    const cashInc = cashIncomesSumByCurrency[cur] || 0;
    const cashExp = cashExpensesSumByCurrency[cur] || 0;
    const bankSum = bankBalancesSumByCurrency[cur] || 0;
    acc[cur] = (cashInc - cashExp) + bankSum;
    return acc;
  }, {});

  const bankBalancesSumDefault = budgetService.sumBalancesDefaultCurrency(currencyCode, todayStr);

  const menuItems = [
    { name: 'Dashboard', icon: LayoutDashboard, color: COLORS.skyBlue },
    { name: 'Income', icon: CircleDollarSign, color: COLORS.green },
    { name: 'Expenses', icon: Wallet, color: COLORS.red },
    { name: 'Accounts', icon: Landmark, color: '#0EA5E9' },
    { name: 'Bills', icon: Calendar, color: COLORS.purple },
    { name: 'Budget', icon: Folder, color: COLORS.orange },
    { name: 'Reports', icon: Presentation, color: COLORS.orange },
  ];

  // Keep expense categories synchronized with Budget categories + Medical + Misc/Other
  const syncedExpenseCategories = (() => {
    const budgetCats = normalizeBudgetCategories(plannedBudget?.categories);
    const merged = [...categories];
    budgetCats.forEach(bc => {
      const existing = merged.find(c => c.name.toLowerCase() === bc.name.toLowerCase());
      if (!existing) {
        merged.push({
          id: bc.id,
          name: bc.name,
          icon: Star,
          subCategories: (bc.subCategories || []).map(s => ({ id: s.id, name: s.name, icon: Star })),
        });
      } else if (Array.isArray(bc.subCategories) && bc.subCategories.length > 0) {
        const existingSubs = existing.subCategories || [];
        const newSubs = [...existingSubs];
        bc.subCategories.forEach(bs => {
          if (!newSubs.some(es => es.name.toLowerCase() === bs.name.toLowerCase())) {
            newSubs.push({ id: bs.id, name: bs.name, icon: existing.icon || Star });
          }
        });
        existing.subCategories = newSubs;
      }
    });
    return merged;
  })();

  const handleAddYear = () => {
    const newYear = window.prompt('Enter new year (e.g. 2027):');
    if (newYear && !isNaN(newYear) && newYear.length === 4) {
      if (!years.includes(newYear)) {
        const updatedYears = [...years, newYear].sort();
        setYears(updatedYears);
        setSelectedYear(newYear);
        setSelectedMonth('Full Year');
      } else {
        alert('Year already exists!');
      }
    } else if (newYear !== null) {
      alert('Please enter a valid 4-digit year.');
    }
  };

  const handleDeleteYear = () => {
    if (years.length <= 1) {
      alert('You must have at least one year.');
      return;
    }
    const confirm = window.confirm(`Are you sure you want to delete the year ${selectedYear}?`);
    if (confirm) {
      const updatedYears = years.filter(y => y !== selectedYear);
      setYears(updatedYears);
      setSelectedYear(updatedYears[updatedYears.length - 1]);
    }
  };

  const defaultCurrencyCode = defaultCurrencyObj.code;

  // Live notifications: overdue/pending bills, pending budget payments, over-budget alerts, and income updates
  const notifications = useMemo(() => {
    const items = [];
    const todayStr = getTodayDateString();
    const [yearStr, monthStr, dayStr] = todayStr.split('-');
    const currentPeriodKey = `${yearStr}-${monthStr}`;
    const currentDayNum = parseInt(dayStr, 10) || 1;
    const fmt = (amt, cur = defaultCurrencyCode) => formatCurrency(amt, cur, currencies);

    // 1. Bills — overdue or pending payment this month
    (bills || []).forEach(bill => {
      if (bill.startPeriod && currentPeriodKey < bill.startPeriod) return;
      const amount = getBillAmountForPeriodKey(bill, currentPeriodKey);
      if (amount <= 0 || bill.paidMonths?.[currentPeriodKey]) return;
      const dueDayNum = parseInt(bill.dueDay, 10);
      const isOverdue = !Number.isNaN(dueDayNum) && dueDayNum > 0 && currentDayNum > dueDayNum;
      items.push({
        id: `bill-${bill.id}-${currentPeriodKey}`,
        kind: isOverdue ? 'overdue' : 'pending',
        title: isOverdue ? `Overdue Bill: ${bill.name}` : `Pending Bill: ${bill.name}`,
        message: isOverdue
          ? `${fmt(amount)} was due on day ${dueDayNum} — please review and pay.`
          : `${fmt(amount)} pending payment this month${dueDayNum ? ` (due day ${dueDayNum})` : ''}.`,
        targetMenu: 'Bills',
      });
    });

    // 2. Planned Budget — unpaid scheduled items (e.g. Loans, Rent, etc.) & over-budget alerts
    const monthExpenses = expenses.filter(e => e.date?.startsWith(currentPeriodKey));
    const spentByCategory = monthExpenses.reduce((acc, e) => {
      const key = (e.category || '').toLowerCase();
      acc[key] = (acc[key] || 0) + (Number(e.amount) || 0);
      return acc;
    }, {});

    normalizeBudgetCategories(plannedBudget?.categories).forEach(cat => {
      const hasSubs = Array.isArray(cat.subCategories) && cat.subCategories.length > 0;
      if (hasSubs) {
        cat.subCategories.forEach(sub => {
          if (sub.startPeriod && currentPeriodKey < sub.startPeriod) return;
          if (sub.endPeriod && currentPeriodKey > sub.endPeriod) return;
          const amt = resolveItemAmountForPeriod(sub, currentPeriodKey);
          if (amt > 0 && !sub.paidMonths?.[currentPeriodKey] && !cat.paidMonths?.[currentPeriodKey]) {
            items.push({
              id: `budget-sub-${cat.id}-${sub.id}-${currentPeriodKey}`,
              kind: 'pending',
              title: `Pending Payment: ${cat.name} (${sub.name})`,
              message: `${fmt(amt)} budgeted for ${currentPeriodKey} is still unpaid.`,
              targetMenu: 'Budget',
            });
          }
        });
      } else {
        if ((!cat.startPeriod || currentPeriodKey >= cat.startPeriod) && (!cat.endPeriod || currentPeriodKey <= cat.endPeriod)) {
          const amt = resolveItemAmountForPeriod(cat, currentPeriodKey);
          if (amt > 0 && !cat.paidMonths?.[currentPeriodKey]) {
            items.push({
              id: `budget-cat-${cat.id}-${currentPeriodKey}`,
              kind: 'pending',
              title: `Pending Budget: ${cat.name}`,
              message: `${fmt(amt)} planned for ${currentPeriodKey} is not marked paid yet.`,
              targetMenu: 'Budget',
            });
          }
        }
      }

      const plannedTotal = resolveCategoryTotalForPeriod(cat, currentPeriodKey);
      const actualTotal = spentByCategory[cat.name.toLowerCase()] || 0;
      if (plannedTotal > 0 && actualTotal > plannedTotal) {
        items.push({
          id: `overbudget-${cat.id}-${currentPeriodKey}`,
          kind: 'overdue',
          title: `Over Budget: ${cat.name}`,
          message: `Spent ${fmt(actualTotal)} of ${fmt(plannedTotal)} planned.`,
          targetMenu: 'Budget',
        });
      }
    });

    // 3. Recurring Incomes — pending confirmation & confirmed income updates
    (recurringIncomes || []).forEach(inc => {
      if (inc.startPeriod && currentPeriodKey < inc.startPeriod) return;
      const amt = Number(inc.amount) || 0;
      if (amt <= 0) return;
      const label = inc.name || inc.category || 'Income';
      const cur = inc.currency || defaultCurrencyCode;
      if (!inc.confirmedMonths?.[currentPeriodKey]) {
        items.push({
          id: `income-pending-${inc.id}-${currentPeriodKey}`,
          kind: 'income_pending',
          title: `Pending Income: ${label}`,
          message: `${fmt(amt, cur)} scheduled (${inc.frequency || 'monthly'}) — confirm when received.`,
          targetMenu: 'Income',
        });
      } else {
        items.push({
          id: `income-confirmed-${inc.id}-${currentPeriodKey}`,
          kind: 'income_update',
          title: `Income Confirmed: ${label}`,
          message: `${fmt(amt, cur)} recorded in your account for ${currentPeriodKey}.`,
          targetMenu: 'Income',
        });
      }
    });

    return items;
  }, [bills, plannedBudget, expenses, recurringIncomes, currencies, defaultCurrencyCode]);

  const activeNotifications = useMemo(
    () => notifications.filter(n => !dismissedNotifications.includes(n.id)),
    [notifications, dismissedNotifications]
  );

  const handleBankTransfer = ({ fromAccountId, toAccountId, amount, date, notes }) => {
    const fromComputed = computedBankAccounts.find(a => a.id === fromAccountId);
    const toComputed = computedBankAccounts.find(a => a.id === toAccountId);
    if (!fromComputed || !toComputed) {
      throw new Error('Selected bank accounts could not be found.');
    }
    const available = Number(fromComputed.balance) || 0;
    if (available <= 0 || amount > available) {
      throw new Error(
        `Insufficient funds in ${fromComputed.bankName}: available balance is ${formatCurrency(available, fromComputed.currency, currencies)}.`
      );
    }

    const convertedAmount =
      fromComputed.currency === toComputed.currency
        ? amount
        : convertCurrency(amount, fromComputed.currency, toComputed.currency, currencies);

    const updatedAccounts = bankAccounts.map(acc => {
      if (acc.id === fromAccountId) {
        const balances = Array.isArray(acc.balances) && acc.balances.length > 0
          ? [...acc.balances]
          : [parseFloat(acc.balance) || 0];
        balances[0] = (parseFloat(balances[0]) || 0) - amount;
        const total = balances.reduce((s, v) => s + (parseFloat(v) || 0), 0);
        return { ...acc, balances, balance: total };
      }
      if (acc.id === toAccountId) {
        const balances = Array.isArray(acc.balances) && acc.balances.length > 0
          ? [...acc.balances]
          : [parseFloat(acc.balance) || 0];
        balances[0] = (parseFloat(balances[0]) || 0) + convertedAmount;
        const total = balances.reduce((s, v) => s + (parseFloat(v) || 0), 0);
        return { ...acc, balances, balance: total };
      }
      return acc;
    });

    setBankAccounts(updatedAccounts);
    setBankTransfers(prev => [
      {
        id: Date.now().toString(),
        fromAccountId,
        toAccountId,
        fromName: `${fromComputed.bankName} (${fromComputed.accountType})`,
        toName: `${toComputed.bankName} (${toComputed.accountType})`,
        amount,
        convertedAmount,
        fromCurrency: fromComputed.currency,
        toCurrency: toComputed.currency,
        date,
        notes,
      },
      ...prev,
    ]);
  };

  if (!isLoggedIn) {
    return <Login onLoginSuccess={() => setIsLoggedIn(true)} />;
  }

  return (
    <div className="min-h-screen flex font-sans transition-colors duration-300" style={{ backgroundColor: COLORS.bgMain, color: COLORS.textPrimary }}>
      {/* Sidebar Overlay (mobile) */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-20 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <Sidebar
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        COLORS={COLORS}
        activeMenu={activeMenu}
        setActiveMenu={setActiveMenu}
        menuItems={menuItems}
      />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="h-20 flex items-center justify-between px-6 lg:px-10 shrink-0 border-b transition-colors duration-300" style={{ backgroundColor: COLORS.bgMain, borderColor: COLORS.border }}>
          <div className="flex items-center gap-4 lg:hidden mr-4">
            <button className="p-2 rounded-lg cursor-pointer" onClick={() => setSidebarOpen(true)} style={{ color: COLORS.textSecondary }}>
              <Menu className="w-5 h-5" />
            </button>
          </div>
          
          <div className="flex-1 max-w-xl">
            <div className="flex items-center px-4 py-2 rounded-lg border transition-all" style={{ backgroundColor: COLORS.bgCard, borderColor: COLORS.border }}>
              <Search className="w-4 h-4 mr-3" style={{ color: COLORS.textSecondary }} />
              <input 
                type="text" 
                placeholder="Search reports..." 
                className="bg-transparent border-none focus:outline-none text-sm w-full"
                style={{ color: COLORS.textPrimary }}
              />
            </div>
          </div>
          
          <div className="flex items-center gap-5 ml-4">
            <button
              onClick={loadAll}
              disabled={syncStatus === 'syncing'}
              title={syncStatus === 'error' ? `Supabase Error: ${syncError} (Click to retry)` : 'Live synced with Supabase (Click to refresh)'}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer disabled:opacity-60"
              style={{
                borderColor: syncStatus === 'error' ? COLORS.red : COLORS.border,
                color: syncStatus === 'error' ? COLORS.red : syncStatus === 'synced' ? COLORS.green : COLORS.textSecondary,
                backgroundColor: COLORS.bgCard,
              }}
            >
              {syncStatus === 'syncing' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Syncing...</span>
                </>
              ) : syncStatus === 'error' ? (
                <>
                  <CloudOff className="w-3.5 h-3.5" />
                  <span>Sync Error</span>
                </>
              ) : (
                <>
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Live</span>
                </>
              )}
            </button>

            <button 
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="transition-colors hover:opacity-80 cursor-pointer" 
              style={{ color: COLORS.textSecondary }}
            >
              {isDarkMode ? <Sun className="w-5 h-5 text-yellow-400" /> : <Moon className="w-5 h-5" />}
            </button>

            <div className="relative">
              <button
                onClick={() => {
                  setNotificationsOpen(prev => !prev);
                  setProfileDropdownOpen(false);
                }}
                className="relative transition-colors hover:opacity-80 cursor-pointer"
                style={{ color: COLORS.textSecondary }}
                title="Notifications"
              >
                <Bell className="w-5 h-5" />
                {activeNotifications.length > 0 && (
                  <span
                    className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center border-2"
                    style={{ backgroundColor: COLORS.red, borderColor: COLORS.bgMain }}
                  >
                    {activeNotifications.length > 9 ? '9+' : activeNotifications.length}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setNotificationsOpen(false)}
                  />
                  <div
                    className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border shadow-2xl z-50 overflow-hidden"
                    style={{
                      backgroundColor: COLORS.bgCard,
                      borderColor: COLORS.border,
                      boxShadow: '0 15px 35px -5px rgba(0, 0, 0, 0.4)',
                    }}
                  >
                    <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: COLORS.border }}>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold" style={{ color: COLORS.textPrimary }}>
                          Notifications
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-[#4FD1F5]/15 text-[#4FD1F5]">
                          {activeNotifications.length}
                        </span>
                      </div>
                      {activeNotifications.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setDismissedNotifications(notifications.map(n => n.id))}
                          className="text-xs font-semibold text-[#4FD1F5] hover:underline cursor-pointer"
                        >
                          Clear all
                        </button>
                      )}
                    </div>

                    <div className="max-h-96 overflow-y-auto divide-y" style={{ borderColor: COLORS.border }}>
                      {activeNotifications.length === 0 ? (
                        <div className="px-4 py-8 text-center">
                          <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-400 opacity-80" />
                          <p className="text-sm font-medium" style={{ color: COLORS.textPrimary }}>
                            All caught up!
                          </p>
                          <p className="text-xs mt-0.5" style={{ color: COLORS.textSecondary }}>
                            No pending payments or alerts right now.
                          </p>
                        </div>
                      ) : (
                        activeNotifications.map(item => {
                          const isOverdue = item.kind === 'overdue';
                          const isIncomeUpdate = item.kind === 'income_update';
                          const accentColor = isOverdue
                            ? COLORS.red
                            : isIncomeUpdate
                              ? COLORS.green
                              : item.kind === 'income_pending'
                                ? '#4FD1F5'
                                : COLORS.orange;
                          return (
                            <div
                              key={item.id}
                              onClick={() => {
                                setActiveMenu(item.targetMenu);
                                setNotificationsOpen(false);
                              }}
                              className="px-4 py-3 hover:bg-white/5 transition-colors cursor-pointer flex items-start gap-3"
                              style={{ borderColor: COLORS.border }}
                            >
                              <div
                                className="p-2 rounded-xl shrink-0 mt-0.5"
                                style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
                              >
                                {isOverdue ? (
                                  <AlertTriangle className="w-4 h-4" />
                                ) : isIncomeUpdate ? (
                                  <CheckCircle2 className="w-4 h-4" />
                                ) : (
                                  <Clock className="w-4 h-4" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-bold truncate" style={{ color: COLORS.textPrimary }}>
                                  {item.title}
                                </p>
                                <p className="text-xs mt-0.5 leading-relaxed" style={{ color: COLORS.textSecondary }}>
                                  {item.message}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDismissedNotifications(prev => [...prev, item.id]);
                                }}
                                className="p-1 rounded-lg hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                                style={{ color: COLORS.textSecondary }}
                                title="Dismiss"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="relative">
              <button 
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center gap-3 pl-4 border-l focus:outline-none cursor-pointer group" 
                style={{ borderColor: COLORS.border }}
              >
                <div className="hidden sm:flex flex-col items-end">
                  <span className="text-sm font-bold transition-colors group-hover:text-[#4FD1F5]" style={{ color: COLORS.textPrimary }}>
                    {userProfile?.nickname || currentUser?.user_metadata?.nickname || (currentUser?.email ? currentUser.email.split('@')[0] : 'Lahiru T')}
                  </span>
                  <span className="text-xs text-right max-w-[160px] truncate" style={{ color: COLORS.textSecondary }}>
                    {currentUser?.email || 'Personal Account'}
                  </span>
                </div>
                <img src={userProfile?.avatarUrl || userProfileImg} alt="Profile" className="w-9 h-9 rounded-full object-cover ring-2 ring-transparent group-hover:ring-[#4FD1F5] transition-all" />
              </button>

              {profileDropdownOpen && (
                <>
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setProfileDropdownOpen(false)}
                  />
                  <div 
                    className="absolute right-0 mt-2 w-56 rounded-xl border shadow-xl p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200"
                    style={{ 
                      backgroundColor: COLORS.bgCard, 
                      borderColor: COLORS.border,
                      boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.3), 0 8px 10px -6px rgba(0, 0, 0, 0.3)'
                    }}
                  >
                    <div className="px-3 py-2 border-b mb-1" style={{ borderColor: COLORS.border }}>
                      <p className="text-xs font-semibold" style={{ color: COLORS.textSecondary }}>Signed in as</p>
                      <p className="text-sm font-bold truncate" style={{ color: COLORS.textPrimary }}>
                        {currentUser?.email || 'lahirut85'}
                      </p>
                    </div>

                    <button 
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        setIsProfileModalOpen(true);
                      }}
                      className="w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg transition-colors hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                      style={{ color: COLORS.textPrimary }}
                    >
                      <User className="w-4 h-4 text-[#4FD1F5]" />
                      Profile Settings
                    </button>

                    <button 
                      onClick={handleLogout}
                      className="w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg transition-colors hover:bg-red-500/10 hover:text-red-400 flex items-center gap-2 cursor-pointer"
                      style={{ color: COLORS.textPrimary }}
                    >
                      <TrendingDown className="w-4 h-4 rotate-45 text-red-500" />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Dynamic Content Area */}
        <div className="flex-1 overflow-auto p-6 lg:p-10">
          {activeMenu === 'Dashboard' ? (
            <DashboardView
              COLORS={COLORS}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              selectedYear={selectedYear}
              setSelectedYear={setSelectedYear}
              selectedDay={selectedDay}
              setSelectedDay={setSelectedDay}
              years={years}
              handleAddYear={handleAddYear}
              handleDeleteYear={handleDeleteYear}
              ALL_MONTHS={ALL_MONTHS}
              filteredExpenses={dashboardFilteredExpenses}
              filteredIncomes={dashboardFilteredIncomes}
              prevExpenses={dashboardPrevExpenses}
              prevIncomes={dashboardPrevIncomes}
              bankBalancesSumDefault={bankBalancesSumDefault}
              balancesByCurrency={balancesByCurrency}
              activeCurrencies={activeCurrencies}
              currencies={currencies}
              categories={syncedExpenseCategories}
              INCOME_CATEGORIES={incomeCategories}
              isDarkMode={isDarkMode}
              plannedBudget={plannedBudget}
              bills={bills}
              recurringIncomes={recurringIncomes}
              onEditBudget={() => setActiveMenu('Budget')}
              onEditBills={() => setActiveMenu('Bills')}
            />
          ) : activeMenu === 'Expenses' ? (
            <ExpensesView
              COLORS={COLORS}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              selectedYear={selectedYear}
              setSelectedYear={setSelectedYear}
              selectedDay={selectedDay}
              setSelectedDay={setSelectedDay}
              years={years}
              ALL_MONTHS={ALL_MONTHS}
              setFormType={setFormType}
              categories={syncedExpenseCategories}
              setEditingExpenseId={setEditingExpenseId}
              setIsAddExpenseOpen={setIsAddExpenseOpen}
              activeCurrencies={activeCurrencies}
              currencies={currencies}
              filteredExpenses={filteredExpenses}
              isDarkMode={isDarkMode}
              handleEditExpense={handleEditExpense}
              handleDeleteExpense={handleDeleteExpense}
            />
          ) : activeMenu === 'Income' ? (
            <IncomeView
              COLORS={COLORS}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              selectedYear={selectedYear}
              setSelectedYear={setSelectedYear}
              selectedDay={selectedDay}
              setSelectedDay={setSelectedDay}
              years={years}
              ALL_MONTHS={ALL_MONTHS}
              setFormType={setFormType}
              setEditingExpenseId={setEditingExpenseId}
              setIsAddExpenseOpen={setIsAddExpenseOpen}
              activeCurrencies={activeCurrencies}
              currencies={currencies}
              filteredIncomes={filteredIncomes}
              INCOME_CATEGORIES={incomeCategories}
              isDarkMode={isDarkMode}
              handleEditIncome={handleEditIncome}
              handleDeleteIncome={handleDeleteIncome}
              recurringIncomes={recurringIncomes}
              setRecurringIncomes={setRecurringIncomes}
              computedBankAccounts={computedBankAccounts}
              onRecordConfirmedIncome={handleRecordConfirmedIncome}
              onRemoveConfirmedIncome={handleRemoveConfirmedIncome}
            />
          ) : activeMenu === 'Accounts' ? (
            <AccountsView
              COLORS={COLORS}
              setEditingBankAccountId={setEditingBankAccountId}
              setIsBankModalOpen={setIsBankModalOpen}
              computedBankAccounts={computedBankAccounts}
              currencies={currencies}
              handleEditBankAccount={handleEditBankAccount}
              handleDeleteBankAccount={handleDeleteBankAccount}
              onOpenTransferModal={(fromId) => {
                setTransferFromId(fromId || '');
                setIsTransferModalOpen(true);
              }}
              bankTransfers={bankTransfers}
            />
          ) : activeMenu === 'Bills' ? (
            <BillsView
              COLORS={COLORS}
              bills={bills}
              setBills={setBills}
              currencies={currencies}
              selectedYear={selectedYear}
              setSelectedYear={setSelectedYear}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              years={years}
              ALL_MONTHS={ALL_MONTHS}
              computedBankAccounts={computedBankAccounts}
              onRecordPaidExpense={handleRecordPaidExpense}
              onRemovePaidExpense={handleRemovePaidExpense}
            />
          ) : activeMenu === 'Reports' ? (
            <ReportsView
              COLORS={COLORS}
              isDarkMode={isDarkMode}
              selectedYear={selectedYear}
              setSelectedYear={setSelectedYear}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              selectedDay={selectedDay}
              setSelectedDay={setSelectedDay}
              years={years}
              ALL_MONTHS={ALL_MONTHS}
              currencies={currencies}
              expenses={expenses}
              incomes={incomes}
              computedBankAccounts={computedBankAccounts}
              balancesByCurrency={balancesByCurrency}
              plannedBudget={plannedBudget}
              bills={bills}
              recurringIncomes={recurringIncomes}
            />
          ) : activeMenu === 'Budget' ? (
            <BudgetView
              COLORS={COLORS}
              plannedBudget={plannedBudget}
              setPlannedBudget={setPlannedBudget}
              currencies={currencies}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              selectedYear={selectedYear}
              setSelectedYear={setSelectedYear}
              years={years}
              ALL_MONTHS={ALL_MONTHS}
              dashboardFilteredIncomes={dashboardFilteredIncomes}
              dashboardFilteredExpenses={dashboardFilteredExpenses}
              computedBankAccounts={computedBankAccounts}
              onRecordPaidExpense={handleRecordPaidExpense}
              onRemovePaidExpense={handleRemovePaidExpense}
            />
          ) : (
            <div className="max-w-7xl mx-auto text-left">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight" style={{ color: COLORS.textPrimary }}>{activeMenu}</h1>
                  <p className="text-sm mt-1" style={{ color: COLORS.textSecondary }}>Manage your {activeMenu.toLowerCase()} here.</p>
                </div>
              </div>
              <div className="mt-8 p-12 text-center rounded-2xl border" style={{ borderColor: COLORS.border, backgroundColor: COLORS.bgCard }}>
                <Folder className="w-12 h-12 mx-auto mb-4 opacity-40" />
                <h3 className="text-lg font-semibold" style={{ color: COLORS.textPrimary }}>Under Development</h3>
                <p className="text-sm mt-2" style={{ color: COLORS.textSecondary, opacity: 0.7 }}>Content for {activeMenu} will be added here soon.</p>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Modular Modals */}
      <TransactionModal
        key={`${isAddExpenseOpen}-${editingExpenseId || 'new'}`}
        isAddExpenseOpen={isAddExpenseOpen}
        setIsAddExpenseOpen={setIsAddExpenseOpen}
        formType={formType}
        editingTransaction={editingExpenseId ? (formType === 'income' ? incomes.find(i => i.id === editingExpenseId) : expenses.find(e => e.id === editingExpenseId)) : null}
        onSave={handleSaveExpense}
        INCOME_CATEGORIES={incomeCategories}
        categories={syncedExpenseCategories}
        setIsCategoriesManagerOpen={() => handleOpenCategoriesManager(formType)}
        handleOpenSubCategoriesManager={handleOpenSubCategoriesManager}
        currencies={currencies}
        setIsCurrencyManagerOpen={setIsCurrencyManagerOpen}
        computedBankAccounts={computedBankAccounts}
      />

      <BankModal
        key={`${isBankModalOpen}-${editingBankAccountId || 'new'}`}
        isBankModalOpen={isBankModalOpen}
        setIsBankModalOpen={setIsBankModalOpen}
        editingAccount={budgetService.bankAccounts.find(b => b.id === editingBankAccountId) || null}
        onSave={handleSaveBankAccount}
        customBanks={customBanks}
        setCustomBanks={setCustomBanks}
        customAccountTypes={customAccountTypes}
        setCustomAccountTypes={setCustomAccountTypes}
        customBranches={customBranches}
        setCustomBranches={setCustomBranches}
        currencies={currencies}
        setIsCurrencyManagerOpen={setIsCurrencyManagerOpen}
      />

      <CurrencyManagerModal
        isCurrencyManagerOpen={isCurrencyManagerOpen}
        setIsCurrencyManagerOpen={setIsCurrencyManagerOpen}
        selectedCurrencyToAdd={selectedCurrencyToAdd}
        setSelectedCurrencyToAdd={setSelectedCurrencyToAdd}
        ALL_CURRENCIES={ALL_CURRENCIES}
        currencies={currencies}
        setCurrencies={setCurrencies}
      />

      <CategoryManagerModal
        isCategoriesManagerOpen={isCategoriesManagerOpen}
        setIsCategoriesManagerOpen={setIsCategoriesManagerOpen}
        categories={managedCategories}
        setCategories={setManagedCategories}
        handleDeleteCategory={handleDeleteCategory}
        handleStartEditCategory={handleStartEditCategory}
        handleOpenSubCategoriesManager={handleOpenSubCategoriesManager}
        handleStartAddCategory={handleStartAddCategory}
        handleStartEditSubCategory={handleStartEditSubCategory}
        isAddCategoryOpen={isAddCategoryOpen}
        setIsAddCategoryOpen={setIsAddCategoryOpen}
        newCategoryName={newCategoryName}
        setNewCategoryName={setNewCategoryName}
        newCategoryIcon={newCategoryIcon}
        setNewCategoryIcon={setNewCategoryIcon}
        handleSaveNewCategory={handleSaveNewCategory}
        isEditCategoryOpen={isEditCategoryOpen}
        setIsEditCategoryOpen={setIsEditCategoryOpen}
        editingCategory={editingCategory}
        setEditingCategory={setEditingCategory}
        editCategoryName={editCategoryName}
        setEditCategoryName={setEditCategoryName}
        editCategoryIcon={editCategoryIcon}
        setEditCategoryIcon={setEditCategoryIcon}
        handleSaveCategoryEdit={handleSaveCategoryEdit}
        isSubCategoriesManagerOpen={isSubCategoriesManagerOpen}
        setIsSubCategoriesManagerOpen={setIsSubCategoriesManagerOpen}
        activeParentCategory={activeParentCategory}
        setActiveParentCategory={setActiveParentCategory}
        isAddSubCategoryOpen={isAddSubCategoryOpen}
        setIsAddSubCategoryOpen={setIsAddSubCategoryOpen}
        newSubCategoryName={newSubCategoryName}
        setNewSubCategoryName={setNewSubCategoryName}
        newSubCategoryIcon={newSubCategoryIcon}
        setNewSubCategoryIcon={setNewSubCategoryIcon}
        handleSaveNewSubCategory={handleSaveNewSubCategory}
        isEditSubCategoryOpen={isEditSubCategoryOpen}
        setIsEditSubCategoryOpen={setIsEditSubCategoryOpen}
        editingSubCategory={editingSubCategory}
        setEditingSubCategory={setEditingSubCategory}
        editSubCategoryName={editSubCategoryName}
        setEditSubCategoryName={setEditSubCategoryName}
        editSubCategoryIcon={editSubCategoryIcon}
        setEditSubCategoryIcon={setEditSubCategoryIcon}
        handleSaveEditSubCategory={handleSaveEditSubCategory}
        handleDeleteSubCategory={handleDeleteSubCategory}
        handleStartAddSubCategory={handleStartAddSubCategory}
        AVAILABLE_ICONS={AVAILABLE_ICONS}
        Star={Star}
      />

      <ProfileModal
        key={`${isProfileModalOpen}-${currentUser?.id || 'guest'}`}
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        COLORS={COLORS}
        currentUser={currentUser}
        userProfile={userProfile}
        setUserProfile={setUserProfile}
        defaultAvatar={userProfileImg}
      />

      <TransferModal
        key={`${isTransferModalOpen}-${transferFromId || 'any'}`}
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        COLORS={COLORS}
        computedBankAccounts={computedBankAccounts}
        currencies={currencies}
        initialFromAccountId={transferFromId}
        onTransfer={handleBankTransfer}
      />
    </div>
  );
};

export default Dashboard;
