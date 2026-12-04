import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Landmark,
  PieChart,
  AlertTriangle,
  FileText,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  ShieldCheck,
  AlertCircle,
  ShoppingCart,
  Settings,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Trash2,
  Package,
  Edit2,
  Save,
  X,
  KeyRound,
  Check,
  Ban,
  ListFilter,
  RotateCcw,
  Terminal,
  Send,
  Loader2,
  XCircle,
  Info,
  Globe,
  CreditCard,
  Power,
  Sliders,
  FlaskConical,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Modal } from '../../components/ui/Modal';
import { NoticeModal } from '../../components/ui/NoticeModal';
import { OrderTypePluginInfo, PluginFeatureFlags, ProductCatalogItem } from '../../types';
import { api } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useLoading } from '../../context/LoadingContext';
import { NeverBounceEmailTester } from '../../components/ui/NeverBounceEmailTester';

const ICON_MAP: Record<string, any> = {
  Landmark,
  PieChart,
  AlertTriangle,
  FileText,
  ShoppingCart,
  CreditCard,
};

function isValidLuhnClient(cardNumber: string): boolean {
  const digits = cardNumber.replace(/\D/g, '');
  if (!digits || digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function isValidABARoutingClient(routing: string): boolean {
  const digits = routing.replace(/\D/g, '');
  if (digits.length !== 9) return false;
  const d = digits.split('').map((n) => parseInt(n, 10));
  const checksum = (3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + 1 * (d[2] + d[5] + d[8])) % 10;
  return checksum === 0;
}

function detectCardBrandClient(cardNumber: string): 'VS' | 'MC' | 'DS' | 'AX' | 'UNKNOWN' {
  const digits = cardNumber.replace(/\D/g, '');
  if (/^4/.test(digits)) return 'VS';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'MC';
  if (/^(6011|65|64[4-9])/.test(digits)) return 'DS';
  if (/^3[47]/.test(digits)) return 'AX';
  return 'UNKNOWN';
}

interface StreamLog {
  id: string;
  text: string;
  type: 'info' | 'shield' | 'gateway' | 'success' | 'warn' | 'error';
  timestamp: string;
}

export const OrderSubmitPage: React.FC = () => {
  const { user } = useAuth();
  const { showLoading, hideLoading } = useLoading();
  const [orderTypes, setOrderTypes] = useState<OrderTypePluginInfo[]>([]);
  const [selectedType, setSelectedType] = useState<OrderTypePluginInfo | null>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [customerReference, setCustomerReference] = useState(`REF-${Date.now().toString().slice(-6)}`);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState<'SELECT' | 'EMAIL_VERIFY' | 'FORM' | 'RESULT'>('SELECT');
  const [verifyEmailVal, setVerifyEmailVal] = useState<string>('');
  const [isEmailValidated, setIsEmailValidated] = useState<boolean>(false);
  const [emailValidationMessage, setEmailValidationMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resultOrder, setResultOrder] = useState<any>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Custom Feature Alert Modal State
  const [notice, setNotice] = useState<{ isOpen: boolean; title?: string; message: string }>({
    isOpen: false,
    message: '',
  });

  // Execution Stream Modal State
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [modalPhase, setModalPhase] = useState<'CONFIRM' | 'STREAM' | 'COMPLETE'>('CONFIRM');
  const [streamLogs, setStreamLogs] = useState<StreamLog[]>([]);

  // Admin Customization Modal State
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [configPlugin, setConfigPlugin] = useState<OrderTypePluginInfo | null>(null);
  const [workflowEnabledState, setWorkflowEnabledState] = useState<boolean>(true);
  const [featureFlagsState, setFeatureFlagsState] = useState<PluginFeatureFlags>({});
  const [disabledFieldList, setDisabledFieldList] = useState<string[]>([]);
  const [fixedFieldsState, setFixedFieldsState] = useState<Record<string, string>>({
    SOURCEID: 'GGS',
    COMPANYID: '233',
  });
  const [disabledOptionsState, setDisabledOptionsState] = useState<Record<string, string[]>>({});
  const [productsState, setProductsState] = useState<ProductCatalogItem[]>([]);
  const [savingConfig, setSavingConfig] = useState(false);
  const [togglingWorkflowId, setTogglingWorkflowId] = useState<string | null>(null);
  const [togglingEnvId, setTogglingEnvId] = useState<string | null>(null);

  // Dynamic Fixate New Field State
  const [newFixedFieldName, setNewFixedFieldName] = useState<string>('');
  const [newFixedFieldValue, setNewFixedFieldValue] = useState<string>('');

  // Product Editing State
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editProductDraft, setEditProductDraft] = useState({ name: '', prodId: '', promoId: '', companyId: '' });

  // New Product Draft State for Admin
  const [newProduct, setNewProduct] = useState({ name: '', prodId: '', promoId: '', companyId: '' });
  const [adminTab, setAdminTab] = useState<'CONTROLS' | 'PRODUCTS' | 'FIXED' | 'OPTIONS' | 'FIELDS'>('CONTROLS');
  const [selectedOptionFieldName, setSelectedOptionFieldName] = useState<string>('PAYMETHOD');

  const navigate = useNavigate();

  const [loadingOrderTypes, setLoadingOrderTypes] = useState(true);
  const [workflowPage, setWorkflowPage] = useState(1);
  const [workflowsPerPage, setWorkflowsPerPage] = useState(5);

  const totalWorkflowPages = Math.max(1, Math.ceil(orderTypes.length / workflowsPerPage));
  const safeWorkflowPage = Math.min(workflowPage, totalWorkflowPages);
  const paginatedOrderTypes = orderTypes.slice(
    (safeWorkflowPage - 1) * workflowsPerPage,
    safeWorkflowPage * workflowsPerPage
  );

  useEffect(() => {
    fetchOrderTypes();
  }, []);

  const fetchOrderTypes = async () => {
    setLoadingOrderTypes(true);
    showLoading('Loading order processing workflows & plugin schemas...');
    try {
      const res: any = await api.get('/order-types');
      const list = res.data || [];
      setOrderTypes(list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingOrderTypes(false);
      hideLoading();
    }
  };

  const initFormForPlugin = (plugin: OrderTypePluginInfo) => {
    const uniqueUUID = crypto.randomUUID();
    const fixedMap = plugin.fixedFields || {};
    const enabledProds = plugin.products?.filter((p) => p.enabled) || [];
    const defaultProd = enabledProds.length > 0 ? enabledProds[0] : null;
    const useCatalog = plugin.featureFlags?.productCatalogSelector !== false && Boolean(defaultProd);

    setSelectedProductId(useCatalog && defaultProd ? defaultProd.id : '');

    const canonicalAgentName = user
      ? `${user.firstName || ''} ${user.lastName || ''}`.trim().slice(0, 30)
      : '';

    const initialData: Record<string, any> = {
      TRACKINGID: uniqueUUID,
      BILLCOUNTRY: 'US',
      ORDERSOURCE: 'API',
      ...(plugin.paymentChannel === 'ACH'
        ? {
            PAYMETHOD: 'CH',
            ...(canonicalAgentName ? { SALESID: canonicalAgentName } : {}),
          }
        : {}),
      ...(useCatalog && defaultProd
        ? {
            PRODID: defaultProd.prodId,
            ...(plugin.usesPromoId && defaultProd.promoId ? { PROMOID: defaultProd.promoId } : {}),
            ...(!plugin.usesPromoId && defaultProd.companyId ? { COMPANYID: defaultProd.companyId } : {}),
          }
        : {}),
      ...fixedMap,
    };

    setFormData(initialData);
    setCustomerReference(`REF-${Date.now().toString().slice(-6)}`);
    setErrors({});
    setSubmitError(null);
  };

  const handleSelectType = (plugin: OrderTypePluginInfo) => {
    if (!plugin.enabled) {
      setNotice({
        isOpen: true,
        title: 'Workflow Disabled',
        message: `"${plugin.name}" is currently disabled. Enable it using the workflow toggle or Manage Settings before submitting orders.`,
      });
      return;
    }

    setSelectedType(plugin);
    initFormForPlugin(plugin);
    if (plugin.featureFlags?.emailVerificationGate !== false) {
      setVerifyEmailVal('');
      setIsEmailValidated(false);
      setEmailValidationMessage(null);
      setStep('EMAIL_VERIFY');
    } else {
      setIsEmailValidated(false);
      setStep('FORM');
    }
  };

  const handleQuickToggleWorkflow = async (plugin: OrderTypePluginInfo, e: React.MouseEvent) => {
    e.stopPropagation();
    setTogglingWorkflowId(plugin.typeId);
    try {
      await api.patch(`/order-types/${plugin.typeId}/fields`, {
        enabled: !plugin.enabled,
      });
      await fetchOrderTypes();
    } catch (err: any) {
      setNotice({
        isOpen: true,
        title: 'Workflow Toggle Error',
        message: err.message || 'Failed to update workflow status.',
      });
    } finally {
      setTogglingWorkflowId(null);
    }
  };

  const handleQuickToggleEnvironment = async (plugin: OrderTypePluginInfo, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const nextEnv: 'test' | 'live' = plugin.featureFlags?.environment === 'live' ? 'test' : 'live';
    setTogglingEnvId(plugin.typeId);
    try {
      await api.patch(`/order-types/${plugin.typeId}/fields`, {
        featureFlags: {
          ...(plugin.featureFlags || {}),
          environment: nextEnv,
        },
      });
      const res: any = await api.get('/order-types');
      const updatedList: OrderTypePluginInfo[] = res.data || [];
      setOrderTypes(updatedList);
      if (selectedType && selectedType.typeId === plugin.typeId) {
        const refreshed = updatedList.find((p) => p.typeId === plugin.typeId);
        if (refreshed) setSelectedType(refreshed);
      }
    } catch (err: any) {
      setNotice({
        isOpen: true,
        title: 'Environment Toggle Error',
        message: err.message || 'Failed to switch gateway environment.',
      });
    } finally {
      setTogglingEnvId(null);
    }
  };

  const handleClearForm = () => {
    if (!selectedType) return;
    initFormForPlugin(selectedType);
  };

  const handleProductSelect = (productId: string) => {
    setSelectedProductId(productId);
    const prod = selectedType?.products?.find((p) => p.id === productId);
    if (prod && selectedType) {
      setFormData((prev) => ({
        ...prev,
        PRODID: prod.prodId,
        ...(selectedType.usesPromoId && prod.promoId ? { PROMOID: prod.promoId } : {}),
        ...(!selectedType.usesPromoId && prod.companyId && !(selectedType.fixedFields && 'COMPANYID' in selectedType.fixedFields)
          ? { COMPANYID: prod.companyId }
          : {}),
      }));
    }
  };

  const AUTOCOMPLETE_MAP: Record<string, string> = {
    FIRSTNAME: 'given-name',
    LASTNAME: 'family-name',
    BILLINGNAME: 'name',
    EMAIL: 'email',
    HOMEAREA: 'tel-area-code',
    HOMEPHONE: 'tel-local',
    BILLADDR1: 'address-line1',
    BILLADDR2: 'address-line2',
    BILLCITY: 'address-level2',
    BILLSTATE: 'address-level1',
    BILLZIP: 'postal-code',
    BILLCOUNTRY: 'country',
    CREDNUM: 'cc-number',
    CREDEXP: 'cc-exp',
    CVV2: 'cc-csc',
  };

  const US_STATE_MAP_CLIENT: Record<string, string> = {
    ALABAMA: 'AL', ALASKA: 'AK', ARIZONA: 'AZ', ARKANSAS: 'AR', CALIFORNIA: 'CA',
    COLORADO: 'CO', CONNECTICUT: 'CT', DELAWARE: 'DE', FLORIDA: 'FL', GEORGIA: 'GA',
    HAWAII: 'HI', IDAHO: 'ID', ILLINOIS: 'IL', INDIANA: 'IN', IOWA: 'IA',
    KANSAS: 'KS', KENTUCKY: 'KY', LOUISIANA: 'LA', MAINE: 'ME', MARYLAND: 'MD',
    MASSACHUSETTS: 'MA', MICHIGAN: 'MI', MINNESOTA: 'MN', MISSISSIPPI: 'MS', MISSOURI: 'MO',
    MONTANA: 'MT', NEBRASKA: 'NE', NEVADA: 'NV', NEWHAMPSHIRE: 'NH', NEWJERSEY: 'NJ',
    NEWMEXICO: 'NM', NEWYORK: 'NY', NORTHCAROLINA: 'NC', NORTHDAKOTA: 'ND', OHIO: 'OH',
    OKLAHOMA: 'OK', OREGON: 'OR', PENNSYLVANIA: 'PA', RHODEISLAND: 'RI', SOUTHCAROLINA: 'SC',
    SOUTHDAKOTA: 'SD', TENNESSEE: 'TN', TEXAS: 'TX', UTAH: 'UT', VERMONT: 'VT',
    VIRGINIA: 'VA', WASHINGTON: 'WA', WESTVIRGINIA: 'WV', WISCONSIN: 'WI', WYOMING: 'WY',
    DISTRICTOFCOLUMBIA: 'DC', PUERTORICO: 'PR',
  };

  const COUNTRY_MAP_CLIENT: Record<string, string> = {
    UNITEDSTATES: 'US',
    UNITEDSTATESOFAMERICA: 'US',
    USA: 'US',
    US: 'US',
    CANADA: 'CA',
    MEXICO: 'MX',
    UNITEDKINGDOM: 'GB',
    GREATBRITAIN: 'GB',
    UK: 'GB',
    AUSTRALIA: 'AU',
  };

  const normalizeStateClient = (input?: string): string => {
    if (!input) return '';
    const trimmed = String(input).trim();
    if (/^[A-Za-z]{2}$/.test(trimmed)) return trimmed.toUpperCase();
    const key = trimmed.toUpperCase().replace(/[^A-Z]/g, '');
    return US_STATE_MAP_CLIENT[key] || trimmed.slice(0, 2).toUpperCase();
  };

  const normalizeCountryClient = (input?: string): string => {
    if (!input) return 'US';
    const trimmed = String(input).trim();
    if (/^[A-Za-z]{2}$/.test(trimmed)) return trimmed.toUpperCase();
    const key = trimmed.toUpperCase().replace(/[^A-Z]/g, '');
    return COUNTRY_MAP_CLIENT[key] || trimmed.slice(0, 2).toUpperCase();
  };

  const normalizePhoneClient = (rawArea?: string, rawPhone?: string): { homeArea: string; homePhone: string } => {
    let areaDigits = String(rawArea || '').replace(/\D/g, '');
    let phoneDigits = String(rawPhone || '').replace(/\D/g, '');

    if (phoneDigits.length === 11 && phoneDigits.startsWith('1')) phoneDigits = phoneDigits.slice(1);
    if (areaDigits.length === 11 && areaDigits.startsWith('1')) areaDigits = areaDigits.slice(1);

    if (phoneDigits.length === 10) {
      areaDigits = phoneDigits.slice(0, 3);
      phoneDigits = phoneDigits.slice(3, 10);
    } else if (areaDigits.length === 10) {
      phoneDigits = areaDigits.slice(3, 10);
      areaDigits = areaDigits.slice(0, 3);
    }

    return {
      homeArea: areaDigits.slice(0, 3),
      homePhone: phoneDigits.slice(0, 7),
    };
  };

  const normalizeCardExpClient = (input?: string): string => {
    if (!input) return '';
    const trimmed = String(input).trim();
    if (!trimmed) return '';

    if (/[\/\-\s]/.test(trimmed)) {
      const parts = trimmed.split(/[\/\-\s]+/).filter(Boolean);
      if (parts.length >= 2) {
        const month = parts[0].padStart(2, '0');
        let year = parts[1];
        if (year.length === 4) year = year.slice(-2);
        return `${month}${year}`;
      }
    }

    const digits = trimmed.replace(/\D/g, '');
    if (digits.length === 3) return `0${digits}`;
    if (digits.length === 6) return `${digits.slice(0, 2)}${digits.slice(-2)}`;

    return digits;
  };

  const validateSingleField = (name: string, value: any, currentFormData: Record<string, any>): string | null => {
    const valStr = value !== undefined && value !== null ? String(value).trim() : '';

    const fieldDef = selectedType?.formSchema.find((f: any) => f.name === name);
    if (fieldDef?.required && !valStr && name !== 'BILLINGNAME') {
      return `${fieldDef.label} is required.`;
    }

    const isAchPlugin = selectedType?.paymentChannel === 'ACH';
    const strictChecksum = selectedType?.featureFlags?.strictChecksumValidation !== false;
    const paymethod = String(currentFormData.PAYMETHOD || formData.PAYMETHOD || (isAchPlugin ? 'CH' : '')).toUpperCase().trim();

    // Conditional payment requirements when active PAYMETHOD matches
    if (paymethod === 'CH' && (name === 'ROUTENUM' || name === 'ACCTNUM') && !valStr) {
      return `${fieldDef?.label || name} is required for ACH Checking payments.`;
    }
    if (['VS', 'MC', 'DS', 'AX'].includes(paymethod) && (name === 'CREDNUM' || name === 'CREDEXP' || name === 'CVV2') && !valStr) {
      return `${fieldDef?.label || name} is required for Credit Card payments.`;
    }

    if (!valStr && name !== 'BILLINGNAME') return null;

    if (name === 'EMAIL') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valStr)) {
        return 'Invalid email address format (e.g. user@example.com).';
      }
    }

    if (name === 'PRODID' && isAchPlugin && valStr.length > 8) {
      return 'Order360 Promotion Code (PRODID) cannot exceed 8 characters.';
    }

    if (name === 'ORDERSOURCE' && isAchPlugin && !/^[A-Za-z0-9_-]{1,16}$/.test(valStr)) {
      return 'ORDERSOURCE allows letters, digits, _ and - only (max 16 chars).';
    }

    if (name === 'BILLSTATE') {
      const norm = normalizeStateClient(valStr);
      if (!norm || !/^[A-Za-z]{2}$/.test(norm)) {
        return 'State must be a valid 2-letter state code or full state name (e.g., Arizona -> AZ).';
      }
    }

    if (name === 'BILLZIP') {
      if (!/^\d{5}(-\d{4})?$/.test(valStr)) {
        return 'ZIP code must be 5 digits (e.g., 85032) or 5+4 format.';
      }
    }

    if (name === 'BILLCOUNTRY') {
      const norm = normalizeCountryClient(valStr);
      if (!norm || !/^[A-Za-z]{2}$/.test(norm)) {
        return 'Country must be a valid 2-letter ISO country code or full country name (e.g., United States -> US).';
      }
    }

    if (name === 'HOMEAREA') {
      const areaDigits = valStr.replace(/\D/g, '');
      if (areaDigits.length !== 3) {
        return 'Area code must be exactly 3 numeric digits.';
      }
    }

    if (name === 'HOMEPHONE') {
      const digitsOnly = valStr.replace(/\D/g, '');
      const homeAreaEnabled = !selectedType?.formSchema.find((f) => f.name === 'HOMEAREA')?.disabled;
      if (isAchPlugin && !homeAreaEnabled) {
        if (digitsOnly.length !== 10 && !(digitsOnly.length === 11 && digitsOnly.startsWith('1'))) {
          return 'Phone number must be 10 numeric digits (e.g. 5125550100).';
        }
      } else if (digitsOnly.length !== 7 && digitsOnly.length !== 10 && !(digitsOnly.length === 11 && digitsOnly.startsWith('1'))) {
        return 'Phone number must be 7 numeric digits (or 10 digits including area code).';
      }
    }

    if (name === 'CREDNUM' && ['VS', 'MC', 'DS', 'AX'].includes(paymethod)) {
      const cardDigits = valStr.replace(/\D/g, '');
      if (isAchPlugin && cardDigits.length > 16) {
        return 'Card number cannot exceed 16 digits (never shorten).';
      }
      if (strictChecksum && !isValidLuhnClient(cardDigits)) {
        return 'Invalid Credit Card Number. Failed Luhn checksum algorithm validation.';
      }
      if (strictChecksum) {
        const detected = detectCardBrandClient(cardDigits);
        if (detected !== 'UNKNOWN' && detected !== paymethod) {
          return `Card prefix matches ${detected}, but selected Payment Method is ${paymethod}. Please align Payment Method with card type.`;
        }
      }
    }

    if (name === 'CREDEXP' && ['VS', 'MC', 'DS', 'AX'].includes(paymethod)) {
      const normExp = normalizeCardExpClient(valStr);
      if (!/^(0[1-9]|1[0-2])\d{2}$/.test(normExp)) {
        return 'Expiration date must be 4 digits (MMYY) with a valid month (01-12) or MM/YY format.';
      }
    }

    if (name === 'CVV2' && ['VS', 'MC', 'DS', 'AX'].includes(paymethod)) {
      if (!/^\d{3,4}$/.test(valStr)) {
        return 'CVV security code must be 3 or 4 numeric digits.';
      }
    }

    if (name === 'ROUTENUM' && paymethod === 'CH') {
      if (!/^\d{9}$/.test(valStr)) {
        return 'Bank routing number must be exactly 9 numeric digits (never shorten).';
      }
      if (strictChecksum && !isValidABARoutingClient(valStr)) {
        return 'Invalid Routing Number. Failed Federal Reserve 9-digit ABA checksum.';
      }
    }

    if (name === 'ACCTNUM' && paymethod === 'CH') {
      if (!/^\d{4,17}$/.test(valStr)) {
        return 'Bank account number must be 4 to 17 numeric digits only (never shorten).';
      }
    }

    return null;
  };

  const handleInputChange = (name: string, value: any) => {
    const isFixedField = selectedType?.fixedFields && name in selectedType.fixedFields;
    if (name === 'TRACKINGID' || isFixedField) {
      return;
    }

    setFormData((prev) => {
      const updated = { ...prev, [name]: value };

      // Auto-populate BILLINGNAME as FIRSTNAME + LASTNAME
      if (name === 'FIRSTNAME' || name === 'LASTNAME') {
        const fn = name === 'FIRSTNAME' ? value : updated.FIRSTNAME || '';
        const ln = name === 'LASTNAME' ? value : updated.LASTNAME || '';
        updated.BILLINGNAME = `${fn} ${ln}`.trim();
      }

      // Auto-split phone numbers ONLY when HOMEAREA is active; for Order360 10-digit HOMEPHONE keep 10 digits clean
      const homeAreaEnabled = !selectedType?.formSchema.find((f) => f.name === 'HOMEAREA')?.disabled;
      if ((name === 'HOMEPHONE' || name === 'HOMEAREA') && homeAreaEnabled) {
        const phone = normalizePhoneClient(updated.HOMEAREA, updated.HOMEPHONE);
        if (phone.homeArea) updated.HOMEAREA = phone.homeArea;
        if (phone.homePhone) updated.HOMEPHONE = phone.homePhone;
      } else if (name === 'HOMEPHONE' && !homeAreaEnabled) {
        let digits = String(value || '').replace(/\D/g, '');
        if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
        updated.HOMEPHONE = digits.slice(0, 10);
      }

      // Auto-normalize CREDEXP if slash/dash format or >= 5 chars
      if (name === 'CREDEXP' && (value.includes('/') || value.includes('-') || value.includes(' ') || value.length >= 5)) {
        const normExp = normalizeCardExpClient(value);
        if (normExp.length === 4) {
          updated.CREDEXP = normExp;
        }
      }

      return updated;
    });

    if (errors[name]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  };

  const handleInputBlur = (name: string, value: any) => {
    const isFixedField = selectedType?.fixedFields && name in selectedType.fixedFields;
    if (name === 'TRACKINGID' || isFixedField || ['PRODID', 'PROMOID'].includes(name)) return;

    // Apply normalization on blur for Phone, Card Expiration, State and Country
    const homeAreaEnabled = !selectedType?.formSchema.find((f) => f.name === 'HOMEAREA')?.disabled;
    if ((name === 'HOMEPHONE' || name === 'HOMEAREA') && homeAreaEnabled) {
      setFormData((prev) => {
        const phone = normalizePhoneClient(prev.HOMEAREA, prev.HOMEPHONE);
        return {
          ...prev,
          HOMEAREA: phone.homeArea || prev.HOMEAREA,
          HOMEPHONE: phone.homePhone || prev.HOMEPHONE,
        };
      });
    }

    if (name === 'CREDEXP' && value) {
      const normExp = normalizeCardExpClient(value);
      setFormData((prev) => ({ ...prev, CREDEXP: normExp }));
    }

    if (name === 'BILLSTATE' && value) {
      const normState = normalizeStateClient(value);
      setFormData((prev) => ({ ...prev, BILLSTATE: normState }));
    }
    if (name === 'BILLCOUNTRY' && value) {
      const normCountry = normalizeCountryClient(value);
      setFormData((prev) => ({ ...prev, BILLCOUNTRY: normCountry }));
    }

    const singleError = validateSingleField(name, value, formData);
    setErrors((prev) => {
      const copy = { ...prev };
      if (singleError) {
        copy[name] = singleError;
      } else {
        delete copy[name];
      }
      return copy;
    });
  };

  const isFieldHiddenByPaymentMethod = (fieldName: string, currentPaymethod: string) => {
    const pm = String(currentPaymethod || '').toUpperCase().trim();
    if (pm === 'CH' && ['CREDNUM', 'CREDEXP', 'CVV2'].includes(fieldName)) return true;
    if (['VS', 'MC', 'DS', 'AX'].includes(pm) && ['ROUTENUM', 'ACCTNUM'].includes(fieldName)) return true;
    return false;
  };

  const validateForm = () => {
    if (!selectedType) return false;
    const newErrors: Record<string, string> = {};
    const activePaymethod = formData.PAYMETHOD || (selectedType.paymentChannel === 'ACH' ? 'CH' : '');

    selectedType.formSchema.forEach((field: any) => {
      if (field.disabled) return;
      if (isFieldHiddenByPaymentMethod(field.name, activePaymethod)) return;
      const isFixedByAdmin = selectedType.fixedFields && field.name in selectedType.fixedFields;
      if (isFixedByAdmin || field.name === 'TRACKINGID') return;

      const val = formData[field.name];
      const err = validateSingleField(field.name, val, formData);
      if (err) {
        newErrors[field.name] = err;
      }
    });

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      setSubmitError('⚠️ Validation Warning: One or more fields do not meet validation requirements. Please fix the highlighted errors.');
      return false;
    }
    setSubmitError(null);
    return true;
  };

  const handleOpenSubmitConfirmation = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      setModalPhase('CONFIRM');
      setStreamLogs([]);
      setShowSubmitModal(true);
    }
  };

  const addStreamLog = (text: string, type: 'info' | 'shield' | 'gateway' | 'success' | 'warn' | 'error' = 'info') => {
    const log: StreamLog = {
      id: Math.random().toString(36).substring(2, 9),
      text,
      type,
      timestamp: new Date().toLocaleTimeString(),
    };
    setStreamLogs((prev) => [...prev, log]);
  };

  const handleExecuteOrderStream = async () => {
    if (!selectedType) return;
    setModalPhase('STREAM');
    setLoading(true);
    setSubmitError(null);

    const idempotencyKey = `IDEM-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    try {
      const gatewayHostLabel = selectedType.gatewayHost || 'api.boilfrog.com';
      const envTag = selectedType.supportsEnvironmentSwitch
        ? ` [${(selectedType.featureFlags?.environment || 'test').toUpperCase()}]`
        : '';

      addStreamLog(`Initializing payload parameters for ${selectedType.name}${envTag}...`, 'info');
      await new Promise((r) => setTimeout(r, 300));

      addStreamLog(`Validating schema rules, checksums & PII masking...`, 'shield');
      await new Promise((r) => setTimeout(r, 350));

      addStreamLog(`Connecting to upstream gateway (https://${gatewayHostLabel}/oms/xml-proxy/importSale)...`, 'gateway');
      await new Promise((r) => setTimeout(r, 400));

      const res: any = await api.post(
        '/orders',
        {
          orderType: selectedType.typeId,
          payload: formData,
          customerReference,
        },
        {
          headers: {
            'idempotency-key': idempotencyKey,
          },
        }
      );

      const orderData = res.data;
      const gatewayReqId = orderData.executionDetails?.requestId || 'req-gateway';
      const gatewayStatus = orderData.status;

      addStreamLog(`Response received from upstream gateway! [RequestId: ${gatewayReqId}]`, 'success');
      await new Promise((r) => setTimeout(r, 300));

      if (gatewayStatus === 'SUCCESS') {
        addStreamLog(`Order execution finalized: APPROVED & Logged in MongoDB database!`, 'success');
      } else if (orderData.executionDetails?.doNotResend && orderData.executionDetails?.outcome === 'unknown') {
        addStreamLog(`AMBIGUOUS RESPONSE (502 / Timeout / [Q1IS): DO NOT RESEND! Verify with support@order360.io.`, 'warn');
      } else if (gatewayStatus === 'DECLINED') {
        addStreamLog(`Order execution finalized: DECLINED by gateway. Saved audit trail.`, 'warn');
      } else if (gatewayStatus === 'VIOLATED') {
        addStreamLog(`Order execution finalized: VIOLATED / DUPLICATE (409). Saved audit trail.`, 'error');
      } else {
        addStreamLog(`Order execution finalized: FAILED. Saved error details in audit log.`, 'error');
      }

      setResultOrder(orderData);
      setModalPhase('COMPLETE');
    } catch (err: any) {
      const errMsg = err.message || 'Order submission failed.';
      addStreamLog(`Error hitting API server: ${errMsg}`, 'error');
      setSubmitError(errMsg);
      if (err.fields) {
        setErrors(err.fields);
      }
      setModalPhase('COMPLETE');
    } finally {
      setLoading(false);
    }
  };

  const handleFinishStreamToResult = () => {
    setShowSubmitModal(false);
    if (resultOrder) {
      setStep('RESULT');
    }
  };

  const handleOpenConfigModal = (plugin: OrderTypePluginInfo, e: React.MouseEvent) => {
    e.stopPropagation();
    setConfigPlugin(plugin);
    setWorkflowEnabledState(plugin.enabled !== false);
    setFeatureFlagsState({
      environment: plugin.featureFlags?.environment || (plugin.supportsEnvironmentSwitch ? 'test' : 'live'),
      emailVerificationGate: plugin.featureFlags?.emailVerificationGate !== false,
      productCatalogSelector: plugin.featureFlags?.productCatalogSelector !== false,
      duplicatePolicyGuard: plugin.featureFlags?.duplicatePolicyGuard !== false,
      strictChecksumValidation: plugin.featureFlags?.strictChecksumValidation !== false,
      blockAmbiguousRetry: plugin.featureFlags?.blockAmbiguousRetry !== false,
      autoTruncateTextFields: plugin.featureFlags?.autoTruncateTextFields ?? Boolean(plugin.paymentChannel === 'ACH'),
    });

    const currentDisabled = plugin.formSchema
      .filter((f: any) => f.disabled && !f.required && f.name !== 'TRACKINGID')
      .map((f: any) => f.name);

    setDisabledFieldList(currentDisabled);
    setFixedFieldsState(plugin.fixedFields || {});
    setDisabledOptionsState(plugin.disabledOptions || {});
    setProductsState(plugin.products || []);

    const selectFields = plugin.formSchema.filter((f: any) => f.type === 'select' && f.options?.length);
    if (selectFields.length > 0) {
      setSelectedOptionFieldName(selectFields[0].name);
    }

    setAdminTab('CONTROLS');
    setEditingProductId(null);
    setNewFixedFieldName('');
    setNewFixedFieldValue('');
    setShowConfigModal(true);
  };

  const handleToggleFieldDisabled = (fieldName: string) => {
    const field = configPlugin?.formSchema.find((f: any) => f.name === fieldName);
    if (field?.required || fieldName === 'TRACKINGID') return;

    setDisabledFieldList((prev) =>
      prev.includes(fieldName) ? prev.filter((name) => name !== fieldName) : [...prev, fieldName]
    );
  };

  const handleToggleOptionDisabled = (fieldName: string, optionValue: string) => {
    setDisabledOptionsState((prev) => {
      const currentList = prev[fieldName] || [];
      const updated = currentList.includes(optionValue)
        ? currentList.filter((v) => v !== optionValue)
        : [...currentList, optionValue];

      return {
        ...prev,
        [fieldName]: updated,
      };
    });
  };

  const handleToggleProductEnabled = (productId: string) => {
    setProductsState((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, enabled: !p.enabled } : p))
    );
  };

  const handleStartEditProduct = (prod: ProductCatalogItem) => {
    setEditingProductId(prod.id);
    setEditProductDraft({
      name: prod.name,
      prodId: prod.prodId,
      promoId: prod.promoId || '',
      companyId: prod.companyId || '',
    });
  };

  const handleSaveEditProduct = (productId: string) => {
    const needsPromo = configPlugin?.usesPromoId !== false;
    if (!editProductDraft.name || !editProductDraft.prodId || (needsPromo && !editProductDraft.promoId)) return;

    setProductsState((prev) =>
      prev.map((p) =>
        p.id === productId
          ? {
              ...p,
              name: editProductDraft.name.trim(),
              prodId: editProductDraft.prodId.toUpperCase().trim(),
              promoId: editProductDraft.promoId ? editProductDraft.promoId.toUpperCase().trim() : '',
              companyId: editProductDraft.companyId ? editProductDraft.companyId.trim() : undefined,
            }
          : p
      )
    );
    setEditingProductId(null);
  };

  const handleRemoveProduct = (productId: string) => {
    setProductsState((prev) => prev.filter((p) => p.id !== productId));
    if (editingProductId === productId) setEditingProductId(null);
  };

  const handleMoveProductOrder = (index: number, direction: 'UP' | 'DOWN') => {
    const targetIndex = direction === 'UP' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= productsState.length) return;
    setProductsState((prev) => {
      const updated = [...prev];
      const [moved] = updated.splice(index, 1);
      updated.splice(targetIndex, 0, moved);
      return updated;
    });
  };

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const needsPromo = configPlugin?.usesPromoId !== false;
    if (!newProduct.name || !newProduct.prodId || (needsPromo && !newProduct.promoId)) return;

    const created: ProductCatalogItem = {
      id: `prod-${Date.now()}`,
      name: newProduct.name.trim(),
      prodId: newProduct.prodId.toUpperCase().trim(),
      promoId: newProduct.promoId ? newProduct.promoId.toUpperCase().trim() : '',
      companyId: newProduct.companyId ? newProduct.companyId.trim() : undefined,
      enabled: true,
    };

    setProductsState((prev) => [...prev, created]);
    setNewProduct({ name: '', prodId: '', promoId: '', companyId: '' });
  };

  const handleUpdateFixedFieldValue = (fieldName: string, value: string) => {
    setFixedFieldsState((prev) => ({
      ...prev,
      [fieldName]: value,
    }));
  };

  const handleRemoveFixedField = (fieldName: string) => {
    setFixedFieldsState((prev) => {
      const copy = { ...prev };
      delete copy[fieldName];
      return copy;
    });
  };

  const handleAddFixedField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFixedFieldName || !newFixedFieldValue) return;

    setFixedFieldsState((prev) => ({
      ...prev,
      [newFixedFieldName]: newFixedFieldValue.trim(),
    }));
    setNewFixedFieldName('');
    setNewFixedFieldValue('');
  };

  const handleSaveFieldConfig = async () => {
    if (!configPlugin) return;
    setSavingConfig(true);
    try {
      await api.patch(`/order-types/${configPlugin.typeId}/fields`, {
        enabled: workflowEnabledState,
        featureFlags: featureFlagsState,
        disabledFields: disabledFieldList,
        fixedFields: fixedFieldsState,
        disabledOptions: disabledOptionsState,
        products: productsState,
      });
      setShowConfigModal(false);
      const refreshed: any = await api.get('/order-types');
      const updatedList: OrderTypePluginInfo[] = refreshed.data || [];
      setOrderTypes(updatedList);

      if (selectedType && selectedType.typeId === configPlugin.typeId) {
        const updated = updatedList.find((p) => p.typeId === configPlugin.typeId);
        if (updated) {
          setSelectedType(updated);
          setFormData((prev) => ({ ...prev, ...fixedFieldsState }));
        }
      }
    } catch (err: any) {
      setNotice({
        isOpen: true,
        title: 'Form Configuration Feature Issue',
        message: err.message || 'Failed to update field settings. Please try again.',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const activeStep = (() => {
    if (modalPhase === 'CONFIRM') return -1;
    const count = streamLogs.length;
    if (count <= 1) return 0;
    if (count === 2) return 1;
    if (count === 3) return 2;
    if (count === 4) return 3;
    return 4;
  })();

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100">
            Submit Execution Order
          </h1>
          <p className="text-xs text-slate-500 dark:text-dark-muted mt-1">
            Select an order workflow type to load its dedicated form schema, validation, and integration adapter.
          </p>
        </div>
      </div>

      {/* STEP 1: Select Order Type (Full-Width Stacked List + Pagination) */}
      {step === 'SELECT' && (
        <div className="space-y-4">
          {orderTypes.length === 0 && !loadingOrderTypes ? (
            <Card className="p-8 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">No Order Workflows Available</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No enabled order workflows are currently active or backend could not be reached.
              </p>
              <Button size="sm" icon={RotateCcw} onClick={fetchOrderTypes}>
                Retry Loading Workflows
              </Button>
            </Card>
          ) : (
            <>
              <div className="flex flex-col space-y-4">
                {paginatedOrderTypes.map((plugin) => {
                  const IconComponent = ICON_MAP[plugin.icon] || FileText;
                  const disabledCount = plugin.formSchema.filter((f: any) => f.disabled).length;
                  const activeProducts = plugin.products?.filter((p) => p.enabled) || [];
                  const fixedKeys = Object.keys(plugin.fixedFields || {});
                  const isDisabledWorkflow = plugin.enabled === false;
                  const isAch = plugin.paymentChannel === 'ACH';

                  return (
                    <div
                      key={plugin.typeId}
                      onClick={() => handleSelectType(plugin)}
                      className={`w-full bg-white dark:bg-dark-card border p-6 rounded-2xl transition-all duration-200 shadow-sm flex flex-col justify-between relative group ${
                        isDisabledWorkflow
                          ? 'border-slate-300 dark:border-slate-800 opacity-65 hover:opacity-90 cursor-not-allowed'
                          : 'border-slate-200 dark:border-dark-border hover:border-brand-500 dark:hover:border-brand-500 hover:shadow-xl cursor-pointer'
                      }`}
                    >
                      <div>
                        {/* Header Row: Icon + Identity on Left, Admin Controls on Right */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                          <div className="flex items-center space-x-4 min-w-0">
                            <div
                              className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform ${
                                isAch
                                  ? 'bg-cyan-500/10 text-cyan-500'
                                  : 'bg-brand-500/10 text-brand-500'
                              } ${!isDisabledWorkflow ? 'group-hover:scale-105' : ''}`}
                            >
                              <IconComponent className="w-6 h-6" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center flex-wrap gap-2">
                                <span className="text-[11px] font-semibold text-brand-400 uppercase tracking-wider">
                                  {plugin.category}
                                </span>
                                {plugin.supportsEnvironmentSwitch &&
                                  (user?.role === 'ADMIN' ? (
                                    <button
                                      type="button"
                                      disabled={togglingEnvId === plugin.typeId}
                                      onClick={(e) => handleQuickToggleEnvironment(plugin, e)}
                                      title="Click to switch between Test (staging-api.order360.io) and Live (api.order360.io)"
                                      className={`px-2.5 py-0.5 rounded-lg text-[10px] font-mono font-bold uppercase border transition-all flex items-center space-x-1 ${
                                        plugin.featureFlags?.environment === 'live'
                                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25'
                                          : 'bg-amber-500/15 text-amber-400 border-amber-500/30 hover:bg-amber-500/25'
                                      }`}
                                    >
                                      <FlaskConical className="w-3 h-3" />
                                      <span>
                                        {togglingEnvId === plugin.typeId
                                          ? 'SWITCHING...'
                                          : plugin.featureFlags?.environment === 'live'
                                          ? 'LIVE API (Switch to Test)'
                                          : 'TEST / STAGING (Switch to Live)'}
                                      </span>
                                    </button>
                                  ) : (
                                    <span
                                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${
                                        plugin.featureFlags?.environment === 'live'
                                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                                          : 'bg-amber-500/10 text-amber-400 border-amber-500/25'
                                      }`}
                                    >
                                      {plugin.featureFlags?.environment === 'live' ? 'LIVE API' : 'TEST / STAGING'}
                                    </span>
                                  ))}
                              </div>
                              <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5 group-hover:text-brand-500 transition-colors">
                                {plugin.name}
                              </h3>
                            </div>
                          </div>

                          {user?.role === 'ADMIN' && (
                            <div className="flex items-center space-x-2 flex-shrink-0">
                              <button
                                type="button"
                                disabled={togglingWorkflowId === plugin.typeId}
                                onClick={(e) => handleQuickToggleWorkflow(plugin, e)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors flex items-center space-x-1.5 border ${
                                  isDisabledWorkflow
                                    ? 'bg-rose-500/10 text-rose-500 border-rose-500/25 hover:bg-emerald-500/15 hover:text-emerald-500 hover:border-emerald-500/30'
                                    : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/25 hover:bg-rose-500/15 hover:text-rose-500 hover:border-rose-500/30'
                                }`}
                                title={isDisabledWorkflow ? 'Click to Enable this workflow' : 'Click to Disable this workflow'}
                              >
                                <Power className="w-3.5 h-3.5" />
                                <span>{isDisabledWorkflow ? 'Disabled' : 'Enabled'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleOpenConfigModal(plugin, e)}
                                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-brand-500 hover:text-white transition-colors flex items-center space-x-1.5 shadow-2xs"
                                title="Configure Features, Environment, Products, Fixed Fields & Form Schema (Admin Only)"
                              >
                                <Settings className="w-3.5 h-3.5" />
                                <span>Manage Form &amp; Settings</span>
                              </button>
                            </div>
                          )}
                        </div>

                        <p className="text-xs text-slate-500 dark:text-dark-muted leading-relaxed">
                          {plugin.description}
                        </p>

                        {/* Badges Row */}
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center space-x-1">
                            <Package className="w-3.5 h-3.5" />
                            <span>{activeProducts.length} Active Package{activeProducts.length !== 1 ? 's' : ''}</span>
                          </span>
                          <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center space-x-1">
                            <Lock className="w-3 h-3" />
                            <span>{fixedKeys.length} Fixed ({fixedKeys.join(', ') || 'None'})</span>
                          </span>
                          {disabledCount > 0 && (
                            <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                              {disabledCount} field{disabledCount > 1 ? 's' : ''} hidden
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-brand-500">
                        <span>{isDisabledWorkflow ? 'Workflow Disabled (Enable in Settings)' : 'Open Submission Form'}</span>
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Workflow Pagination Footer */}
              {orderTypes.length > 0 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 px-1 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center space-x-3">
                    <span>
                      Showing{' '}
                      <strong className="text-slate-900 dark:text-white">
                        {(safeWorkflowPage - 1) * workflowsPerPage + 1}
                      </strong>
                      –
                      <strong className="text-slate-900 dark:text-white">
                        {Math.min(safeWorkflowPage * workflowsPerPage, orderTypes.length)}
                      </strong>{' '}
                      of <strong className="text-slate-900 dark:text-white">{orderTypes.length}</strong> execution workflow
                      {orderTypes.length !== 1 ? 's' : ''}
                    </span>
                    <div className="flex items-center space-x-1.5">
                      <span className="text-[11px]">Per page:</span>
                      <select
                        value={workflowsPerPage}
                        onChange={(e) => {
                          setWorkflowsPerPage(Number(e.target.value));
                          setWorkflowPage(1);
                        }}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-brand-500"
                      >
                        <option value={2}>2</option>
                        <option value={5}>5</option>
                        <option value={10}>10</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    <button
                      type="button"
                      disabled={safeWorkflowPage <= 1}
                      onClick={() => setWorkflowPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-semibold hover:border-brand-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      Previous
                    </button>
                    {Array.from({ length: totalWorkflowPages }, (_, idx) => idx + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setWorkflowPage(pageNum)}
                        className={`w-8 h-8 rounded-lg text-xs font-bold border transition-colors ${
                          pageNum === safeWorkflowPage
                            ? 'bg-brand-600 text-white border-brand-600 shadow-sm shadow-brand-500/25'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-brand-500'
                        }`}
                      >
                        {pageNum}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={safeWorkflowPage >= totalWorkflowPages}
                      onClick={() => setWorkflowPage((p) => Math.min(totalWorkflowPages, p + 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-semibold hover:border-brand-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* STEP 1.5: Email Verification Gateway for Import Sale */}
      {step === 'EMAIL_VERIFY' && selectedType && (
        <Card className="max-w-xl mx-auto space-y-6">
          <div className="flex items-center space-x-3.5 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="p-3 rounded-2xl bg-gradient-to-tr from-brand-600 via-indigo-500 to-cyan-500 text-white shadow-lg shadow-brand-500/20">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                Step 1: NeverBounce Email Verification Gateway
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Verify customer email address. Only valid emails auto-populate into the order form.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <NeverBounceEmailTester
              label="Customer Email Address"
              required
              value={verifyEmailVal}
              onChange={(val) => {
                setVerifyEmailVal(val);
                if (emailValidationMessage) setEmailValidationMessage(null);
              }}
              onValidated={(res) => {
                if (res.isValid) {
                  setIsEmailValidated(true);
                  setEmailValidationMessage(null);
                  setFormData((prev) => ({ ...prev, EMAIL: res.email }));
                  // Automatically advance directly into the order form
                  setTimeout(() => {
                    setStep('FORM');
                  }, 400);
                } else {
                  setIsEmailValidated(false);
                  setEmailValidationMessage(`Invalid Email Address (${res.result}). Please enter a valid email address before proceeding.`);
                }
              }}
              placeholder="customer@example.com"
            />

            {emailValidationMessage && (
              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-bold flex items-center space-x-2">
                <XCircle className="w-5 h-5 flex-shrink-0" />
                <span>{emailValidationMessage}</span>
              </div>
            )}

            {isEmailValidated && (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center space-x-2">
                <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
                <span>✓ Email Address Verified & Auto-Populated! You can now proceed to complete the order.</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="secondary" icon={ArrowLeft} onClick={() => setStep('SELECT')}>
              Back to Workflow Selection
            </Button>

            <Button
              type="button"
              disabled={!isEmailValidated}
              icon={ArrowRight}
              onClick={() => setStep('FORM')}
              className={!isEmailValidated ? 'opacity-50 cursor-not-allowed' : 'bg-emerald-600 hover:bg-emerald-700 text-white font-bold'}
            >
              Proceed to Order Form →
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 2: Form Input */}
      {step === 'FORM' && selectedType && (
        <Card title={selectedType.name} subtitle={selectedType.description}>
          {selectedType.supportsEnvironmentSwitch && (
            <div
              className={`mb-5 p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                selectedType.featureFlags?.environment === 'live'
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <FlaskConical className="w-4 h-4 flex-shrink-0" />
                <div>
                  <span className="font-bold uppercase tracking-wider">
                    {selectedType.featureFlags?.environment === 'live'
                      ? 'LIVE PRODUCTION MODE'
                      : 'TEST / STAGING MODE'}
                  </span>
                  <span className="ml-2 font-mono text-[11px] opacity-90">
                    ({selectedType.gatewayHost})
                  </span>
                </div>
              </div>
              {user?.role === 'ADMIN' && (
                <button
                  type="button"
                  disabled={togglingEnvId === selectedType.typeId}
                  onClick={() => handleQuickToggleEnvironment(selectedType)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors self-start sm:self-auto ${
                    selectedType.featureFlags?.environment === 'live'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/35 hover:bg-amber-500/30'
                      : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/30'
                  }`}
                >
                  {togglingEnvId === selectedType.typeId
                    ? 'Switching...'
                    : selectedType.featureFlags?.environment === 'live'
                    ? 'Switch to Test / Staging'
                    : 'Switch to Live Production'}
                </button>
              )}
            </div>
          )}

          {submitError && (
            <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <form onSubmit={handleOpenSubmitConfirmation} className="space-y-6">
            <Input
              label="Customer / Order Reference"
              value={customerReference}
              onChange={(e) => setCustomerReference(e.target.value)}
              required
            />

            {/* Interactive Visual Product / Promotion Selector (Toggleable by Admin featureFlags.productCatalogSelector) */}
            {selectedType.featureFlags?.productCatalogSelector !== false &&
              (selectedType.products?.filter((p) => p.enabled).length || 0) > 0 && (
                <div className="space-y-3">
                  <label className="block text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center space-x-1">
                    <span>{selectedType.usesPromoId ? 'SELECT PRODUCT PACKAGE' : 'SELECT PROMOTION PACKAGE (ORDER360)'}</span>
                    <span className="text-rose-500 font-bold">*</span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {selectedType.products
                      ?.filter((p) => p.enabled)
                      .map((prod) => {
                        const isSelected = selectedProductId === prod.id;

                        return (
                          <div
                            key={prod.id}
                            onClick={() => handleProductSelect(prod.id)}
                            className={`p-4 rounded-2xl border cursor-pointer transition-all duration-300 flex flex-col justify-between space-y-4 relative group ${
                              isSelected
                                ? 'bg-slate-900 border-2 border-indigo-500 shadow-[0_0_25px_rgba(99,102,241,0.25)] ring-1 ring-indigo-500/50'
                                : 'bg-slate-900/60 border border-slate-800/90 hover:border-slate-700 hover:bg-slate-900/80'
                            }`}
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex items-center space-x-3.5">
                                <div
                                  className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shadow-sm ${
                                    isSelected
                                      ? 'bg-indigo-600 text-white'
                                      : 'bg-slate-800/80 text-slate-400 group-hover:text-slate-200'
                                  }`}
                                >
                                  <Package className="w-5 h-5" />
                                </div>
                                <div>
                                  <h4 className="font-extrabold text-white text-sm tracking-tight">{prod.name}</h4>
                                  <span className="text-[11px] text-slate-400 font-medium">
                                    {selectedType.usesPromoId ? 'Package Identifier' : 'Order360 Promotion'}
                                  </span>
                                </div>
                              </div>

                              <div
                                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                                  isSelected
                                    ? 'border-indigo-400 bg-indigo-500 text-white scale-105 shadow-md shadow-indigo-500/30'
                                    : 'border-slate-700 bg-transparent'
                                }`}
                              >
                                {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                              </div>
                            </div>

                            <div className="flex items-center flex-wrap gap-2 text-[11px] font-mono pt-1">
                              <span
                                className={`px-3 py-1.5 rounded-xl font-extrabold border transition-all ${
                                  isSelected
                                    ? 'bg-indigo-950/80 text-indigo-300 border-indigo-500/40 shadow-inner'
                                    : 'bg-indigo-950/30 text-indigo-400/90 border border-indigo-900/40'
                                }`}
                              >
                                PRODID: {prod.prodId}
                              </span>
                              {selectedType.usesPromoId && prod.promoId && (
                                <span
                                  className={`px-3 py-1.5 rounded-xl font-extrabold border transition-all ${
                                    isSelected
                                      ? 'bg-indigo-950/80 text-indigo-300 border-indigo-500/40 shadow-inner'
                                      : 'bg-indigo-950/30 text-indigo-400/90 border border-indigo-900/40'
                                  }`}
                                >
                                  PROMOID: {prod.promoId}
                                </span>
                              )}
                              {!selectedType.usesPromoId && prod.companyId && (
                                <span
                                  className={`px-3 py-1.5 rounded-xl font-extrabold border transition-all ${
                                    isSelected
                                      ? 'bg-cyan-950/80 text-cyan-300 border-cyan-500/40 shadow-inner'
                                      : 'bg-cyan-950/30 text-cyan-400/90 border border-cyan-900/40'
                                  }`}
                                >
                                  COMPANYID: {prod.companyId}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedType.formSchema
                .filter((field: any) => {
                  if (field.disabled) return false;
                  const catalogActive =
                    selectedType.featureFlags?.productCatalogSelector !== false &&
                    (selectedType.products?.filter((p) => p.enabled).length || 0) > 0;
                  if (catalogActive && ['PRODID', 'PROMOID'].includes(field.name)) return false;
                  const activePaymethod = formData.PAYMETHOD || (selectedType.paymentChannel === 'ACH' ? 'CH' : '');
                  if (isFieldHiddenByPaymentMethod(field.name, activePaymethod)) return false;
                  return true;
                })
                .map((field: any) => {
                  const isFixedByAdmin = selectedType.fixedFields && field.name in selectedType.fixedFields;
                  const isFixedOrAuto = field.name === 'TRACKINGID' || isFixedByAdmin;
                  const fixedVal = isFixedByAdmin ? selectedType.fixedFields?.[field.name] : formData[field.name];
                  const fieldDisabledOptions = selectedType.disabledOptions?.[field.name] || field.disabledOptions || [];

                  return (
                    <div key={field.name} className={field.type === 'textarea' ? 'md:col-span-2' : ''}>
                      {field.name === 'EMAIL' && !isFixedByAdmin ? (
                        isEmailValidated ? (
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                              <span>{field.label} {field.required && <span className="text-rose-500">*</span>}</span>
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center">
                                <ShieldCheck className="w-3.5 h-3.5 mr-1 text-emerald-500" /> NeverBounce Verified & Locked
                              </span>
                            </label>
                            <div className="relative flex items-center">
                              <input
                                type="email"
                                readOnly
                                value={formData.EMAIL || ''}
                                className="w-full bg-emerald-500/5 dark:bg-emerald-950/20 border border-emerald-500/40 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 dark:text-white font-mono cursor-not-allowed pr-28"
                              />
                              <div className="absolute right-2.5 flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold shadow-xs">
                                <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                                <span>Verified</span>
                              </div>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-1 flex items-center">
                              <Lock className="w-3 h-3 mr-1 text-emerald-500" /> Verified email address is locked to maintain order execution integrity.
                            </p>
                          </div>
                        ) : (
                          <NeverBounceEmailTester
                            label={field.label}
                            required={field.required}
                            value={formData.EMAIL || ''}
                            onChange={(val) => handleInputChange('EMAIL', val)}
                            placeholder={field.placeholder}
                          />
                        )
                      ) : field.type === 'select' && !isFixedByAdmin ? (
                        <CustomSelect
                          label={`${field.label}`}
                          required={field.required}
                          value={formData[field.name] || ''}
                          onChange={(val) => handleInputChange(field.name, val)}
                          error={errors[field.name]}
                          options={field.options || []}
                          disabledOptions={fieldDisabledOptions}
                          placeholder={`Select ${field.label}...`}
                        />
                      ) : field.type === 'textarea' && !isFixedByAdmin ? (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                            {field.label} {field.required && <span className="text-rose-500">*</span>}
                          </label>
                          <textarea
                            rows={3}
                            value={formData[field.name] || ''}
                            onChange={(e) => handleInputChange(field.name, e.target.value)}
                            placeholder={field.placeholder}
                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-500"
                          />
                          {errors[field.name] && <p className="text-xs text-rose-500 mt-1 font-medium">{errors[field.name]}</p>}
                        </div>
                      ) : (
                        <div>
                          <Input
                            label={`${field.label} ${field.required ? '*' : ''}`}
                            type={field.type === 'password' && isFixedOrAuto ? 'text' : field.type}
                            value={isFixedByAdmin ? fixedVal : formData[field.name] || ''}
                            onChange={(e) => handleInputChange(field.name, e.target.value)}
                            onBlur={(e) => handleInputBlur(field.name, e.target.value)}
                            autoComplete={AUTOCOMPLETE_MAP[field.name] || 'on'}
                            placeholder={field.placeholder}
                            error={errors[field.name]}
                            readOnly={isFixedOrAuto}
                            className={isFixedOrAuto ? 'bg-slate-100 dark:bg-slate-900/80 text-slate-500 font-mono cursor-not-allowed border-dashed' : ''}
                          />
                          {isFixedOrAuto && (
                            <p className="text-[10px] text-slate-400 mt-1 flex items-center">
                              <Lock className="w-3 h-3 mr-1 text-brand-400" /> Bound value set by Admin ({fixedVal})
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800 gap-3">
              <div className="flex items-center space-x-3">
                <Button type="button" variant="secondary" icon={ArrowLeft} onClick={() => setStep('SELECT')}>
                  Back to Workflow Selection
                </Button>
                <Button type="button" variant="secondary" icon={RotateCcw} onClick={handleClearForm}>
                  Clear Form
                </Button>
              </div>

              <Button type="submit" icon={Send}>
                Submit Execution Order
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* STEP 3: Result Card */}
      {step === 'RESULT' && resultOrder && (
        <Card className="text-center py-8">
          <div
            className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${
              resultOrder.status === 'SUCCESS'
                ? 'bg-emerald-500/10 text-emerald-500'
                : resultOrder.status === 'DECLINED'
                ? 'bg-amber-500/10 text-amber-500'
                : 'bg-rose-500/10 text-rose-500'
            }`}
          >
            {resultOrder.status === 'SUCCESS' ? (
              <CheckCircle2 className="w-10 h-10" />
            ) : (
              <XCircle className="w-10 h-10" />
            )}
          </div>

          <h2 className="text-2xl font-black text-slate-900 dark:text-white">Order Executed & Logged</h2>
          <p className="text-xs text-slate-500 dark:text-dark-muted mt-1">
            Order execution payload processed and saved with full audit & sanitized API log coverage.
          </p>

          <div className="max-w-md mx-auto my-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-left space-y-2.5 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Order ID:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">{resultOrder.orderId}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Execution Status:</span>
              <Badge status={resultOrder.status} />
            </div>
            {resultOrder.executionDetails?.requestId && (
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Gateway RequestId:</span>
                <span className="font-mono text-brand-400 font-bold">{resultOrder.executionDetails.requestId}</span>
              </div>
            )}
            {resultOrder.executionDetails?.externalReference && (
              <div className="flex justify-between items-center">
                <span className="text-slate-500">External Gateway Reference:</span>
                <span className="font-mono text-cyan-400 font-bold">{resultOrder.executionDetails.externalReference}</span>
              </div>
            )}
            {resultOrder.executionDetails?.nextBillDate && (
              <>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Charged Today:</span>
                  <span className="font-mono text-slate-900 dark:text-white font-bold">
                    ${Number(resultOrder.amount ?? 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">First / Next Bill (PT):</span>
                  <span className="font-mono text-emerald-400 font-bold">{resultOrder.executionDetails.nextBillDate}</span>
                </div>
              </>
            )}
            {resultOrder.executionDetails?.duplicateOrderId && (
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Existing Duplicate Order:</span>
                <span className="font-mono text-amber-400 font-bold">#{resultOrder.executionDetails.duplicateOrderId}</span>
              </div>
            )}
            {resultOrder.executionDetails?.gatewayEnvironment && (
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Gateway Environment:</span>
                <span className="font-mono uppercase text-brand-400 font-bold">{resultOrder.executionDetails.gatewayEnvironment}</span>
              </div>
            )}
          </div>

          {resultOrder.executionDetails?.doNotResend && (
            <div className="max-w-lg mx-auto mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-left text-xs text-amber-300 space-y-1.5">
              <div className="font-bold flex items-center text-amber-400">
                <AlertTriangle className="w-4 h-4 mr-1.5 flex-shrink-0" />
                {resultOrder.executionDetails.outcome === 'duplicate'
                  ? 'Duplicate Order Detected (HTTP 409) — Do Not Resend'
                  : 'Ambiguous Gateway Outcome (502 / Timeout / [Q1IS) — DO NOT RESEND'}
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {resultOrder.executionDetails.lastError ||
                  'This sale may have already been saved or charged. Tell the customer the order is being confirmed and contact support@order360.io with the TRACKINGID and RequestId.'}
              </p>
            </div>
          )}

          <div className="flex items-center justify-center space-x-3">
            <Button
              icon={Plus}
              onClick={() => {
                if (selectedType) initFormForPlugin(selectedType);
                setStep('FORM');
              }}
            >
              Submit Another Order
            </Button>
            <Button variant="outline" icon={ArrowRight} onClick={() => navigate('/orders')}>View Order History</Button>
          </div>
        </Card>
      )}

      {/* Confirmation & Live Server Execution Stream Modal */}
      <Modal
        isOpen={showSubmitModal}
        onClose={() => {
          if (!loading) setShowSubmitModal(false);
        }}
        title={
          modalPhase === 'CONFIRM'
            ? 'Confirm Order Execution'
            : modalPhase === 'STREAM'
            ? 'Executing Order Server Stream...'
            : 'Order Stream Completed'
        }
        subtitle={
          modalPhase === 'CONFIRM'
            ? 'Please review execution request before dispatching to the API server.'
            : 'Live stream of client checks, server requests, and upstream gateway responses.'
        }
        maxWidth="2xl"
      >
        <div className="space-y-5 text-xs">
          {/* Phase 1: Confirmation Question */}
          {modalPhase === 'CONFIRM' && (
            <div className="space-y-4 py-2">
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-start space-x-3">
                <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="font-bold text-amber-300 text-xs">Are you sure you want to submit this order?</h4>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    This will dispatch the formatted payload to{' '}
                    <code className="font-mono text-brand-400">{selectedType?.gatewayHost || 'api.boilfrog.com'}</code>
                    {selectedType?.supportsEnvironmentSwitch && (
                      <>
                        {' '}in{' '}
                        <strong className="uppercase text-amber-300">
                          {selectedType.featureFlags?.environment || 'test'}
                        </strong>{' '}
                        mode
                      </>
                    )}{' '}
                    and record the execution in the database.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="text-slate-400">Order Reference:</span>
                  <span className="font-bold text-white">{customerReference}</span>
                </div>
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="text-slate-400">TRACKINGID UUID:</span>
                  <span className="font-bold text-brand-400">{formData.TRACKINGID}</span>
                </div>
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="text-slate-400">Payment Method:</span>
                  <span className="font-bold text-white">{formData.PAYMETHOD}</span>
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <Button variant="outline" icon={X} onClick={() => setShowSubmitModal(false)}>
                  Cancel
                </Button>
                <Button icon={Send} onClick={handleExecuteOrderStream}>
                  Yes, Execute Order Now
                </Button>
              </div>
            </div>
          )}

          {/* Phase 2 & 3: Live UI Stream Terminal & Visual Stepper */}
          {(modalPhase === 'STREAM' || modalPhase === 'COMPLETE') && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 space-y-4 font-mono text-[11px] shadow-inner max-h-[26rem] overflow-y-auto">
                <div className="flex items-center space-x-2 text-slate-400 border-b border-slate-800 pb-2">
                  <Terminal className="w-4 h-4 text-brand-400" />
                  <span className="font-bold uppercase tracking-wider text-[10px]">Server Execution Feed</span>
                </div>

                {/* Visual 5-Step Progress Stepper Diagram Above Terminal Logs */}
                <div className="py-5 px-3 flex items-center justify-between relative border-b border-slate-800/80 mb-2">
                  {/* Step 1: INITIALIZE */}
                  <div className="flex flex-col items-center space-y-2 z-10">
                    <div
                      className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all ${
                        activeStep >= 0
                          ? 'border-cyan-400 bg-cyan-500/10 text-cyan-400 ring-4 ring-cyan-500/10'
                          : 'border-slate-800 text-slate-600'
                      }`}
                    >
                      <Info className="w-4 h-4" />
                    </div>
                    <span
                      className={`text-[9px] font-extrabold uppercase tracking-wider ${
                        activeStep >= 0 ? 'text-cyan-400' : 'text-slate-600'
                      }`}
                    >
                      INITIALIZE
                    </span>
                  </div>

                  <div className={`flex-1 h-0.5 mx-1.5 transition-colors ${activeStep >= 1 ? 'bg-cyan-500/50' : 'bg-slate-800'}`} />

                  {/* Step 2: VALIDATE */}
                  <div className="flex flex-col items-center space-y-2 z-10">
                    <div
                      className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all ${
                        activeStep >= 1
                          ? 'border-cyan-400 bg-cyan-500/10 text-cyan-400 ring-4 ring-cyan-500/10'
                          : 'border-slate-800 text-slate-600'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <span
                      className={`text-[9px] font-extrabold uppercase tracking-wider ${
                        activeStep >= 1 ? 'text-cyan-400' : 'text-slate-600'
                      }`}
                    >
                      VALIDATE
                    </span>
                  </div>

                  <div className={`flex-1 h-0.5 mx-1.5 transition-colors ${activeStep >= 2 ? 'bg-amber-500/50' : 'bg-slate-800'}`} />

                  {/* Step 3: CONNECT */}
                  <div className="flex flex-col items-center space-y-2 z-10">
                    <div
                      className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all ${
                        activeStep >= 2
                          ? 'border-amber-400 bg-amber-500/10 text-amber-400 ring-4 ring-amber-500/10'
                          : 'border-slate-800 text-slate-600'
                      }`}
                    >
                      <Globe className="w-4 h-4" />
                    </div>
                    <span
                      className={`text-[9px] font-extrabold uppercase tracking-wider ${
                        activeStep >= 2 ? 'text-amber-400' : 'text-slate-600'
                      }`}
                    >
                      CONNECT
                    </span>
                  </div>

                  <div className={`flex-1 h-0.5 mx-1.5 transition-colors ${activeStep >= 3 ? 'bg-emerald-500/50' : 'bg-slate-800'}`} />

                  {/* Step 4: RESPONSE */}
                  <div className="flex flex-col items-center space-y-2 z-10">
                    <div
                      className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all ${
                        activeStep >= 3
                          ? 'border-emerald-400 bg-emerald-500/10 text-emerald-400 ring-4 ring-emerald-500/10'
                          : 'border-slate-800 text-slate-600'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <span
                      className={`text-[9px] font-extrabold uppercase tracking-wider ${
                        activeStep >= 3 ? 'text-emerald-400' : 'text-slate-600'
                      }`}
                    >
                      RESPONSE
                    </span>
                  </div>

                  <div
                    className={`flex-1 h-0.5 mx-1.5 transition-colors ${
                      activeStep >= 4
                        ? resultOrder?.status === 'SUCCESS'
                          ? 'bg-emerald-500/50'
                          : 'bg-rose-500/50'
                        : 'bg-slate-800'
                    }`}
                  />

                  {/* Step 5: FINALIZED */}
                  <div className="flex flex-col items-center space-y-2 z-10">
                    <div
                      className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all ${
                        activeStep >= 4
                          ? resultOrder?.status === 'SUCCESS'
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400 ring-4 ring-emerald-500/10'
                            : resultOrder?.status === 'DECLINED'
                            ? 'border-amber-500 bg-amber-500/10 text-amber-400 ring-4 ring-amber-500/10'
                            : 'border-rose-500 bg-rose-500/10 text-rose-500 ring-4 ring-rose-500/10'
                          : 'border-slate-800 text-slate-600'
                      }`}
                    >
                      {activeStep >= 4 ? (
                        resultOrder?.status === 'SUCCESS' ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <XCircle className="w-4 h-4" />
                        )
                      ) : (
                        <XCircle className="w-4 h-4" />
                      )}
                    </div>
                    <span
                      className={`text-[9px] font-extrabold uppercase tracking-wider ${
                        activeStep >= 4
                          ? resultOrder?.status === 'SUCCESS'
                            ? 'text-emerald-400'
                            : resultOrder?.status === 'DECLINED'
                            ? 'text-amber-400'
                            : 'text-rose-500'
                          : 'text-slate-600'
                      }`}
                    >
                      {activeStep >= 4 ? resultOrder?.status || 'FAILED' : 'FINAL'}
                    </span>
                  </div>
                </div>

                {/* Terminal Execution Log Feed Lines */}
                <div className="space-y-2 pt-1">
                  {streamLogs.map((log) => {
                    const IconComp =
                      log.type === 'info'
                        ? Info
                        : log.type === 'shield'
                        ? ShieldCheck
                        : log.type === 'gateway' || log.type === 'warn'
                        ? Globe
                        : log.type === 'success'
                        ? CheckCircle2
                        : XCircle;

                    const textColor =
                      log.type === 'success'
                        ? 'text-cyan-400'
                        : log.type === 'warn' || log.type === 'gateway'
                        ? 'text-amber-400'
                        : log.type === 'error'
                        ? 'text-rose-400'
                        : log.type === 'shield'
                        ? 'text-cyan-400'
                        : 'text-blue-400';

                    return (
                      <div key={log.id} className="flex items-center space-x-2.5 animate-in fade-in duration-150 py-0.5">
                        <span className="text-slate-500 font-normal flex-shrink-0">[{log.timestamp}]</span>
                        <IconComp className={`w-3.5 h-3.5 flex-shrink-0 ${textColor}`} />
                        <span className={`font-semibold ${textColor}`}>{log.text}</span>
                      </div>
                    );
                  })}

                  {modalPhase === 'STREAM' && (
                    <div className="flex items-center space-x-2 text-brand-400 pt-1 font-bold">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Communicating with API gateway...</span>
                    </div>
                  )}
                </div>
              </div>

              {modalPhase === 'COMPLETE' && (
                <div className="flex justify-end pt-2">
                  <Button icon={CheckCircle2} onClick={handleFinishStreamToResult}>
                    View Execution Result & Summary
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>

      {/* Admin Control Panel Modal (Extremely Spacious Layout: maxWidth="4xl") */}
      <Modal
        isOpen={showConfigModal}
        onClose={() => setShowConfigModal(false)}
        title={`Admin Control: ${configPlugin?.name} Configuration`}
        subtitle="Manage Product Catalog, Dynamic Fixed Field Bindings, Dropdown Option Disabling, and Form Schema visibility."
        maxWidth="4xl"
      >
        <div className="space-y-6 text-xs">
          {/* Section Navigation Tabs */}
          <div className="flex flex-wrap border-b border-slate-200 dark:border-slate-800 gap-x-5 gap-y-2">
            <button
              onClick={() => setAdminTab('CONTROLS')}
              className={`pb-3 text-xs font-bold transition-all border-b-2 flex items-center space-x-2 ${
                adminTab === 'CONTROLS'
                  ? 'border-brand-500 text-brand-500'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>Features &amp; Controls</span>
            </button>
            <button
              onClick={() => setAdminTab('PRODUCTS')}
              className={`pb-3 text-xs font-bold transition-all border-b-2 flex items-center space-x-2 ${
                adminTab === 'PRODUCTS'
                  ? 'border-brand-500 text-brand-500'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Package className="w-4 h-4" />
              <span>Product Catalog ({productsState.length})</span>
            </button>
            <button
              onClick={() => setAdminTab('FIXED')}
              className={`pb-3 text-xs font-bold transition-all border-b-2 flex items-center space-x-2 ${
                adminTab === 'FIXED'
                  ? 'border-brand-500 text-brand-500'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Lock className="w-4 h-4" />
              <span>Dynamic Fixed Fields ({Object.keys(fixedFieldsState).length})</span>
            </button>
            <button
              onClick={() => setAdminTab('OPTIONS')}
              className={`pb-3 text-xs font-bold transition-all border-b-2 flex items-center space-x-2 ${
                adminTab === 'OPTIONS'
                  ? 'border-brand-500 text-brand-500'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <ListFilter className="w-4 h-4" />
              <span>Dropdown Options Manager</span>
            </button>
            <button
              onClick={() => setAdminTab('FIELDS')}
              className={`pb-3 text-xs font-bold transition-all border-b-2 flex items-center space-x-2 ${
                adminTab === 'FIELDS'
                  ? 'border-brand-500 text-brand-500'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Eye className="w-4 h-4" />
              <span>Form Schema Visibility</span>
            </button>
          </div>

          {/* TAB 0: WORKFLOW & FEATURE ENABLE/DISABLE CONTROLS */}
          {adminTab === 'CONTROLS' && (
            <div className="space-y-4">
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                Enable or disable this entire workflow, switch gateway environments, and toggle individual operational features without removing any capability.
              </p>

              {/* Master Workflow Switch */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white text-sm flex items-center space-x-2">
                    <Power className="w-4 h-4 text-brand-400" />
                    <span>Workflow Master Switch</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    When disabled, operators cannot view or submit orders for this workflow (Admins can still manage &amp; re-enable it anytime).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setWorkflowEnabledState((prev) => !prev)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 flex-shrink-0 border ${
                    workflowEnabledState
                      ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30 hover:bg-emerald-500/25'
                      : 'bg-rose-500/15 text-rose-500 border-rose-500/30 hover:bg-rose-500/25'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{workflowEnabledState ? 'Workflow Enabled' : 'Workflow Disabled'}</span>
                </button>
              </div>

              {/* Order360 Test vs Live Environment Switcher */}
              {configPlugin?.supportsEnvironmentSwitch && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white text-sm flex items-center space-x-2">
                      <FlaskConical className="w-4 h-4 text-amber-400" />
                      <span>Order360 Gateway Environment</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Switch between Staging (<code className="font-mono">staging-api.order360.io</code> + Test Key) and Live (<code className="font-mono">api.order360.io</code> + Live Key).
                    </p>
                  </div>
                  <div className="flex items-center space-x-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setFeatureFlagsState((prev) => ({ ...prev, environment: 'test' }))}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                        featureFlagsState.environment !== 'live'
                          ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                          : 'bg-slate-100 dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      Test / Staging
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeatureFlagsState((prev) => ({ ...prev, environment: 'live' }))}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                        featureFlagsState.environment === 'live'
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                          : 'bg-slate-100 dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      Live Production
                    </button>
                  </div>
                </div>
              )}

              {/* Granular Feature Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    key: 'emailVerificationGate' as const,
                    title: 'NeverBounce Email Gate',
                    desc: 'Require Step 1 email verification before opening the order form.',
                  },
                  {
                    key: 'productCatalogSelector' as const,
                    title: 'Visual Product Package Selector',
                    desc: 'Show interactive package cards (when off, PRODID can be typed directly).',
                  },
                  {
                    key: 'duplicatePolicyGuard' as const,
                    title: 'Pre-Gateway Duplicate Guard',
                    desc: 'Block repeat submissions locally before calling the upstream gateway.',
                  },
                  {
                    key: 'strictChecksumValidation' as const,
                    title: 'Strict Luhn & ABA Checksums',
                    desc: 'Validate Credit Card Luhn & 9-digit Bank ABA routing checksums pre-flight.',
                  },
                  {
                    key: 'blockAmbiguousRetry' as const,
                    title: '502 / [Q1IS Do-Not-Resend Lock',
                    desc: 'Block retry on ambiguous timeout/502 responses to prevent double-billing.',
                  },
                  {
                    key: 'autoTruncateTextFields' as const,
                    title: 'Auto-Truncate Text to API Max',
                    desc: 'Trim long name/address/tracking text safely (never trims payment digits).',
                  },
                ].map((item) => {
                  const isOn = featureFlagsState[item.key] !== false;
                  return (
                    <div
                      key={item.key}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white text-xs">{item.title}</div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{item.desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setFeatureFlagsState((prev) => ({
                            ...prev,
                            [item.key]: !(prev[item.key] !== false),
                          }))
                        }
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all flex-shrink-0 border ${
                          isOn
                            ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {isOn ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 1: PRODUCT CATALOG MANAGEMENT */}
          {adminTab === 'PRODUCTS' && (
            <div className="space-y-4">
              <p className="text-slate-500 dark:text-slate-400">
                Add, edit values, enable, disable, or remove products in the catalog.
              </p>

              {/* Product List */}
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {productsState.map((prod, index) => {
                  const isEditing = editingProductId === prod.id;

                  return (
                    <div
                      key={prod.id}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                      {isEditing ? (
                        /* Inline Edit View */
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <Input
                              label="Package Name"
                              value={editProductDraft.name}
                              onChange={(e) => setEditProductDraft((p) => ({ ...p, name: e.target.value }))}
                            />
                            <Input
                              label={configPlugin?.usesPromoId === false ? 'PRODID (Promo Code, max 8)' : 'PRODID'}
                              value={editProductDraft.prodId}
                              onChange={(e) => setEditProductDraft((p) => ({ ...p, prodId: e.target.value }))}
                            />
                            {configPlugin?.usesPromoId === false ? (
                              <Input
                                label="COMPANYID (Product # — Optional)"
                                value={editProductDraft.companyId}
                                onChange={(e) => setEditProductDraft((p) => ({ ...p, companyId: e.target.value }))}
                              />
                            ) : (
                              <Input
                                label="PROMOID"
                                value={editProductDraft.promoId}
                                onChange={(e) => setEditProductDraft((p) => ({ ...p, promoId: e.target.value }))}
                              />
                            )}
                          </div>

                          <div className="flex justify-end space-x-2">
                            <Button size="sm" variant="outline" icon={X} onClick={() => setEditingProductId(null)}>
                              Cancel
                            </Button>
                            <Button size="sm" icon={Save} onClick={() => handleSaveEditProduct(prod.id)}>
                              Save Product Changes
                            </Button>
                          </div>
                        </div>
                      ) : (
                        /* Display View */
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center space-x-2">
                            <div className="flex items-center space-x-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-800 mr-1">
                              <button
                                type="button"
                                disabled={index === 0}
                                onClick={() => handleMoveProductOrder(index, 'UP')}
                                className="p-1 rounded text-slate-600 dark:text-slate-400 hover:text-brand-500 disabled:opacity-30 transition-colors"
                                title="Move Package Up"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={index === productsState.length - 1}
                                onClick={() => handleMoveProductOrder(index, 'DOWN')}
                                className="p-1 rounded text-slate-600 dark:text-slate-400 hover:text-brand-500 disabled:opacity-30 transition-colors"
                                title="Move Package Down"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <span className="font-bold text-slate-900 dark:text-white text-sm">{prod.name}</span>
                            <span className="font-mono text-xs text-brand-400 bg-brand-500/10 px-2.5 py-1 rounded-lg border border-brand-500/20 font-bold whitespace-nowrap">
                              {configPlugin?.usesPromoId === false
                                ? `PRODID: ${prod.prodId}${prod.companyId ? ` | COMPANYID: ${prod.companyId}` : ''}`
                                : `PRODID: ${prod.prodId} | PROMOID: ${prod.promoId || ''}`}
                            </span>
                          </div>

                          <div className="flex items-center space-x-2 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartEditProduct(prod)}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-brand-500 hover:text-white transition-colors flex items-center space-x-1.5 whitespace-nowrap"
                              title="Edit Product Details"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              <span>Edit Values</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleProductEnabled(prod.id)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 whitespace-nowrap ${
                                prod.enabled
                                  ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                                  : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                              }`}
                            >
                              {prod.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                              <span>{prod.enabled ? 'Enabled' : 'Disabled'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRemoveProduct(prod.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors flex-shrink-0"
                              title="Remove Product"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add Product Form */}
              <form onSubmit={handleAddProduct} className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center">
                  <Plus className="w-4 h-4 mr-1 text-brand-400" /> Add New Product Package
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Input
                    placeholder="Package Name (e.g. Protection Plan)"
                    value={newProduct.name}
                    onChange={(e) => setNewProduct((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                  <Input
                    placeholder={configPlugin?.usesPromoId === false ? 'PRODID Promo Code (e.g. PROT1990)' : 'PRODID (e.g. HLTH)'}
                    value={newProduct.prodId}
                    onChange={(e) => setNewProduct((p) => ({ ...p, prodId: e.target.value }))}
                    required
                  />
                  {configPlugin?.usesPromoId === false ? (
                    <Input
                      placeholder="COMPANYID Product # (e.g. 233)"
                      value={newProduct.companyId}
                      onChange={(e) => setNewProduct((p) => ({ ...p, companyId: e.target.value }))}
                    />
                  ) : (
                    <Input
                      placeholder="PROMOID (e.g. HLTH790)"
                      value={newProduct.promoId}
                      onChange={(e) => setNewProduct((p) => ({ ...p, promoId: e.target.value }))}
                      required
                    />
                  )}
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm" icon={Plus}>
                    Add Product to Catalog
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 2: DYNAMIC FIXED FIELD BINDINGS */}
          {adminTab === 'FIXED' && (
            <div className="space-y-4">
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                Fixate ANY field in the form schema with a bound constant value. Bound fields are pre-filled automatically in read-only mode for users.
              </p>

              {/* List of Active Fixed Fields */}
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {Object.entries(fixedFieldsState).length === 0 ? (
                  <div className="p-4 text-center text-slate-500 border border-dashed rounded-xl">
                    No fixed fields configured. Add a fixation below.
                  </div>
                ) : (
                  Object.entries(fixedFieldsState).map(([key, val]) => {
                    const fieldDef = configPlugin?.formSchema.find((f: any) => f.name === key);
                    const label = fieldDef ? fieldDef.label : key;

                    return (
                      <div
                        key={key}
                        className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 gap-4"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center space-x-2 truncate">
                            <span className="truncate">{label}</span>
                            <span className="font-mono text-[10px] text-brand-400 bg-brand-500/10 px-2 py-0.5 rounded flex-shrink-0">
                              ({key})
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center space-x-3 w-80 flex-shrink-0">
                          <Input
                            value={val}
                            onChange={(e) => handleUpdateFixedFieldValue(key, e.target.value)}
                            placeholder="Bound value..."
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveFixedField(key)}
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors flex-shrink-0"
                            title="Remove Fixation"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Add New Field Fixation Form */}
              <form onSubmit={handleAddFixedField} className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center">
                  <KeyRound className="w-4 h-4 mr-1 text-brand-400" /> Fixate Any Form Field
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <CustomSelect
                    label="Select Field to Fixate"
                    value={newFixedFieldName}
                    onChange={(val) => setNewFixedFieldName(val)}
                    options={
                      configPlugin?.formSchema
                        .filter((f: any) => !(f.name in fixedFieldsState) && !['PRODID', 'PROMOID', 'TRACKINGID'].includes(f.name))
                        .map((f: any) => ({ label: `${f.label} (${f.name})`, value: f.name })) || []
                    }
                    placeholder="Select Field..."
                  />

                  <Input
                    label="Fixed Bound Value"
                    placeholder="e.g. GGS, 233, US, API, NY"
                    value={newFixedFieldValue}
                    onChange={(e) => setNewFixedFieldValue(e.target.value)}
                    required
                  />
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm" icon={Plus}>
                    Add Field Fixation
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 3: DROPDOWN OPTIONS MANAGER */}
          {adminTab === 'OPTIONS' && (
            <div className="space-y-4">
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                Disable or enable individual dropdown option items for select fields (e.g. Payment Methods, Order Sources).
              </p>

              {/* Field Selector */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <CustomSelect
                  label="Select Dropdown Field to Manage Options"
                  value={selectedOptionFieldName}
                  onChange={(val) => setSelectedOptionFieldName(val)}
                  options={
                    configPlugin?.formSchema
                      .filter((f: any) => f.type === 'select' && f.options?.length)
                      .map((f: any) => ({ label: `${f.label} (${f.name})`, value: f.name })) || []
                  }
                />
              </div>

              {/* Options List */}
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {(() => {
                  const fieldDef = configPlugin?.formSchema.find((f: any) => f.name === selectedOptionFieldName);
                  const opts = fieldDef?.options || [];
                  const disabledList = disabledOptionsState[selectedOptionFieldName] || [];

                  if (opts.length === 0) {
                    return (
                      <div className="p-4 text-center text-slate-500 border border-dashed rounded-xl">
                        No dropdown options found for this field.
                      </div>
                    );
                  }

                  return opts.map((opt) => {
                    const isOptionDisabled = disabledList.includes(opt.value);

                    return (
                      <div
                        key={opt.value}
                        className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 gap-4"
                      >
                        <div className="flex items-center space-x-3">
                          <span className="font-bold text-slate-900 dark:text-white text-xs">{opt.label}</span>
                          <span className="font-mono text-[10px] text-slate-400 bg-slate-200 dark:bg-slate-800 px-2 py-0.5 rounded font-bold">
                            Value: {opt.value}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleOptionDisabled(selectedOptionFieldName, opt.value)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 whitespace-nowrap flex-shrink-0 ${
                            isOptionDisabled
                              ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20 hover:bg-rose-500/20'
                              : 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 hover:bg-emerald-500/20'
                          }`}
                        >
                          {isOptionDisabled ? (
                            <>
                              <Ban className="w-3.5 h-3.5" />
                              <span>Disabled Option</span>
                            </>
                          ) : (
                            <>
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                              <span>Enabled Option</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          )}

          {/* TAB 4: FORM SCHEMA VISIBILITY */}
          {adminTab === 'FIELDS' && (
            <div className="space-y-4">
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                Toggle non-critical form fields on or off. Required API fields and autogenerated tracking parameters cannot be disabled.
              </p>

              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1 divide-y divide-slate-100 dark:divide-slate-800">
                {configPlugin?.formSchema.map((field: any) => {
                  const isDisabled = disabledFieldList.includes(field.name);
                  const isFixed = field.name in fixedFieldsState;
                  const isRequiredApiField = field.required;
                  const isAutoGeneratedField = field.name === 'TRACKINGID';
                  const isProtected = isRequiredApiField || isAutoGeneratedField;

                  return (
                    <div
                      key={field.name}
                      className="flex items-center justify-between py-3 px-4 rounded-xl bg-slate-50/50 dark:bg-slate-950/40 hover:bg-slate-50 dark:hover:bg-slate-900/60 transition-colors gap-4"
                    >
                      <div className="flex items-center space-x-2.5 flex-1 min-w-0 flex-wrap">
                        <span className="font-bold text-slate-900 dark:text-white whitespace-nowrap">{field.label}</span>
                        <span className="font-mono text-[11px] text-slate-400 font-normal whitespace-nowrap">({field.name})</span>
                        {isRequiredApiField && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-500 border border-rose-500/20 whitespace-nowrap">
                            REQUIRED
                          </span>
                        )}
                        {isAutoGeneratedField && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20 whitespace-nowrap">
                            AUTOGENERATED
                          </span>
                        )}
                        {isFixed && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center whitespace-nowrap">
                            <Lock className="w-3 h-3 mr-1" /> FIXED ({fixedFieldsState[field.name]})
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={isProtected}
                        onClick={() => handleToggleFieldDisabled(field.name)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 whitespace-nowrap flex-shrink-0 ${
                          isProtected
                            ? 'bg-slate-200/50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-400 cursor-not-allowed border border-slate-300/30 dark:border-slate-800/30 opacity-80'
                            : isDisabled
                            ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20 hover:bg-rose-500/20'
                            : 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 hover:bg-emerald-500/20'
                        }`}
                        title={
                          isAutoGeneratedField
                            ? 'Autogenerated correlation tracking ID (Cannot be disabled)'
                            : isRequiredApiField
                            ? 'Required field by API specification (Cannot be disabled)'
                            : 'Toggle field visibility'
                        }
                      >
                        {isProtected ? (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>{isAutoGeneratedField ? 'Autogenerated (Always Active)' : 'Required (Always Active)'}</span>
                          </>
                        ) : isDisabled ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Disabled (Hidden)</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Enabled (Active)</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setShowConfigModal(false)}>
              Cancel
            </Button>
            <Button loading={savingConfig} onClick={handleSaveFieldConfig}>
              Save All Configuration
            </Button>
          </div>
        </div>
      </Modal>

      <NoticeModal
        isOpen={notice.isOpen}
        onClose={() => setNotice({ isOpen: false, message: '' })}
        title={notice.title}
        message={notice.message}
      />
    </div>
  );
};
