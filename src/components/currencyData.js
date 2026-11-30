import currencyCodes from "currency-codes";
import { getAllISOCodes, getParamByISO, getParamByParam } from "iso-country-currency";

/**
 * Dynamically resolves currency symbol from 2-letter ISO country code (e.g. 'IN', 'US', 'GB')
 * or 3-letter currency code (e.g. 'INR', 'USD', 'EUR') using `iso-country-currency`.
 */
export const getCurrencySymbolFromIso = (codeOrIso) => {
  if (!codeOrIso) return "₹";
  const trimmed = String(codeOrIso).trim().toUpperCase();
  try {
    if (trimmed.length === 2) {
      const sym = getParamByISO(trimmed, "symbol");
      if (sym) return sym;
    }
    const sym = getParamByParam("currency", trimmed, "symbol");
    if (sym) return sym;
  } catch (e) {
    // lookup not found in iso-country-currency
  }
  try {
    const sym = (0)
      .toLocaleString("en", {
        style: "currency",
        currency: trimmed,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      })
      .replace(/\d/g, "")
      .trim();
    return sym || trimmed;
  } catch (e) {
    return trimmed;
  }
};
export const allISOCodes = typeof getAllISOCodes === "function" ? getAllISOCodes() : [];

// Non-currency commodity/bond basket codes to exclude (e.g. Gold XAU, Silver XAG)
const COMMODITY_CODES = new Set(["XAU", "XAG", "XBA", "XBB", "XBC", "XBD", "XPD", "XPT", "XTS", "XXX"]);

const uniqueCurrenciesMap = new Map();
allISOCodes.forEach((item) => {
  if (item.currency && !uniqueCurrenciesMap.has(item.currency)) {
    const cc = currencyCodes.code(item.currency);
    uniqueCurrenciesMap.set(item.currency, {
      code: item.currency,
      currency: cc ? cc.currency : item.currency,
      symbol: item.symbol || getCurrencySymbolFromIso(item.currency),
      country: item.countryName,
      countryCode: item.iso,
    });
  }
});

export const currencyData = Array.from(uniqueCurrenciesMap.values())
  .filter((c) => !COMMODITY_CODES.has(c.code));

export const getCurrencySymbol = (code) => {
  return getCurrencySymbolFromIso(code);
};

export const POPULAR_CURRENCY_CODES = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "AED",
  "CAD",
  "AUD",
  "SGD",
  "JPY",
  "CHF",
  "CNY",
  "NZD",
  "HKD",
  "KRW",
  "BRL",
  "ZAR",
  "MXN",
  "THB",
  "SAR",
  "QAR",
  "KWD",
  "MYR",
  "IDR",
  "PHP",
];

const popularSet = new Set(POPULAR_CURRENCY_CODES);

const popularList = POPULAR_CURRENCY_CODES.map((code) => {
  const item = currencyData.find((c) => c.code === code);
  const sym = getCurrencySymbol(code);
  return {
    value: code,
    label: `${code} ${sym && sym !== code ? `(${sym}) ` : ""}- ${item ? item.currency : code}`,
    symbol: sym,
    code,
    name: item ? item.currency : code,
  };
});

const otherList = currencyData
  .filter((c) => !popularSet.has(c.code))
  .sort((a, b) => (a.code || "").localeCompare(b.code || ""))
  .map((c) => {
    const sym = getCurrencySymbol(c.code);
    return {
      value: c.code,
      label: `${c.code} ${sym && sym !== c.code ? `(${sym}) ` : ""}- ${c.currency}`,
      symbol: sym,
      code: c.code,
      name: c.currency,
    };
  });

export const CURRENCY_OPTIONS =
  popularList.length > 0 || otherList.length > 0
    ? [...popularList, ...otherList]
    : [
        { value: "INR", label: "INR (₹) - Indian Rupee", symbol: "₹" },
        { value: "USD", label: "USD ($) - US Dollar", symbol: "$" },
        { value: "EUR", label: "EUR (€) - Euro", symbol: "€" },
        { value: "GBP", label: "GBP (£) - British Pound", symbol: "£" },
      ];

const currencyCodesWrapper = {
  data: currencyData,
  code: (c) => uniqueCurrenciesMap.get(c) || currencyCodes.code(c),
};

export default currencyCodesWrapper;
