'use client';

import { useState, useEffect } from 'react';
import { SingleValue } from 'react-select';
import { Button, Input, Select } from '@/components/ui';
import { SelectOption } from '@/components/ui/Select';
import { SearchFilters } from '@/types';
import { PRODUCT_CONDITIONS, SORT_OPTIONS } from '@/constants';
import { parseCurrency } from '@/lib/utils';
import { adService } from '@/services/ad.service';
import { useLanguage } from '@/contexts/LanguageContext';

interface FilterPanelProps {
  filters: SearchFilters;
  onFilterChange: (filters: SearchFilters) => void;
  categories?: { id: string, name: string }[];
  subCategories?: any[];
  onSubCategorySelect?: (subCategory: any | null) => void;
  mode?: 'desktop' | 'mobile';
  selectedSubCategoryName?: string;
  onOpenSubCategoryPicker?: () => void;
}

const EXCLUDED_DELIVERY_CATEGORIES = [
  'Daşınmaz əmlak',
  'Nəqliyyat',
  'Xidmətlər və biznes',
  'İş elanları'
];

const EXCLUDED_DELIVERY_ROOT_SLUGS = [
  'dasinmaz-emlak',
  'xidmetler-ve-biznes',
  'is-elanlari'
];

const EXCLUDED_DELIVERY_ROOT_NAMES = [
  'Daşınmaz əmlak',
  'Xidmətlər və biznes',
  'İş elanları',
  'Недвижимость',
  'Услуги и бизнес',
  'Вакансии'
];

const EXCLUDED_SELLER_TYPE_SLUGS = [
  'is-elanlari',
  'dasinmaz-emlak',
  'xidmetler-ve-biznes',
  'tanisliq'
];

const EXCLUDED_SELLER_TYPE_NAMES = [
  'İş elanları',
  'Daşınmaz əmlak',
  'Xidmətlər və biznes',
  'Tanışlıq',
  'Знакомства'
];

function RadioOptionRow({
  selected,
  label,
  onClick,
}: {
  selected: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3.5 py-1 pl-1 text-left cursor-pointer group"
    >
      <span
        className={`w-5 h-5 rounded-full bg-white border flex items-center justify-center shrink-0 transition-colors ${selected
          ? 'border-[#607afb]'
          : 'border-[#EAEBF2] group-hover:border-[#607afb]'
          }`}
      >
        {selected && <span className="w-[11px] h-[11px] rounded-full bg-[#607afb]" />}
      </span>
      <span className="text-[14.5px] leading-[18px] text-[#212C3A] font-normal truncate">
        {label}
      </span>
    </button>
  );
}

export default function FilterPanel({
  filters,
  onFilterChange,
  categories = [],
  subCategories = [],
  onSubCategorySelect,
  mode = 'desktop',
  selectedSubCategoryName,
  onOpenSubCategoryPicker
}: FilterPanelProps) {
  const isMobile = mode === 'mobile';
  const [localFilters, setLocalFilters] = useState<SearchFilters>(filters);
  const [cities, setCities] = useState<SelectOption[]>([]);
  const { t, language } = useLanguage();

  // Accordion states
  const [isPriceOpen, setIsPriceOpen] = useState(true);
  const [isCityOpen, setIsCityOpen] = useState(!!filters.cityId);
  const [isSubCategoriesOpen, setIsSubCategoriesOpen] = useState(true);
  const [subCategorySearch, setSubCategorySearch] = useState('');
  const [isConditionOpen, setIsConditionOpen] = useState(!!filters.condition);
  const [isDeliveryOpen, setIsDeliveryOpen] = useState(false);
  const [isSellerTypeOpen, setIsSellerTypeOpen] = useState(filters.isStore !== undefined);
  const [openDynamicFields, setOpenDynamicFields] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSubCategorySearch('');
  }, [filters.categoryId]);

  useEffect(() => {
    const fetchCities = async () => {
      try {
        const fetchedCities = await adService.getCities();
        const cityOptions = fetchedCities.map((c: any) => ({
          value: c.id.toString(),
          label: language === 'ru' && c.nameRu ? c.nameRu : c.name
        }));
        setCities([{ value: '', label: t('listings.allCities') }, ...cityOptions]);
      } catch (error) {
        console.error('Failed to fetch cities:', error);
      }
    };
    fetchCities();
  }, [language, t]);

  const handleFilterChange = (key: keyof SearchFilters | 'cityId', value: any) => {
    let finalValue = value;
    if ((key === 'minPrice' || key === 'maxPrice') && typeof value === 'string') {
      finalValue = parseCurrency(value) || undefined;
    }
    const newFilters = { ...localFilters, [key]: finalValue };
    setLocalFilters(newFilters);
    if (isMobile) {
      onFilterChange(newFilters);
    }
  };

  const handleDynamicPropertyChange = (fieldId: string, value: string | undefined) => {
    const newDynamicProps = { ...localFilters.dynamicProperties };
    if (value) {
      newDynamicProps[fieldId] = value;
    } else {
      delete newDynamicProps[fieldId];
    }
    const newFilters = { ...localFilters, dynamicProperties: newDynamicProps };
    setLocalFilters(newFilters);
    if (isMobile) {
      onFilterChange(newFilters);
    }
  };

  // Replace applyFilters with automatic effect (desktop only; mobile drawer commits on Apply)
  useEffect(() => {
    if (isMobile) return;
    // Stringify compare to prevent infinite loop (simple deep compare)
    if (JSON.stringify(localFilters) === JSON.stringify(filters)) return;

    // For price inputs/text, we debounce to avoid API spam
    const timer = setTimeout(() => {
      onFilterChange(localFilters);
    }, 500);

    return () => clearTimeout(timer);
  }, [localFilters, filters, onFilterChange, isMobile]);

  // Sync from props if filters change externally (URL)
  useEffect(() => {
    if (JSON.stringify(localFilters) !== JSON.stringify(filters)) {
      setLocalFilters(filters);
    }
  }, [filters]);

  const resetFilters = () => {
    const emptyFilters: SearchFilters = { sortBy: 'latest' };
    setLocalFilters(emptyFilters);
    onFilterChange(emptyFilters);
  };

  // Helper to find category in tree
  const findCategoryInTree = (cats: any[], id: string): any => {
    for (const cat of cats) {
      if (cat.id === id) return cat;

      // Check subcategories
      if (cat.subCategories?.some((sc: any) => sc.id === id)) {
        return cat; // Return the category that owns these subcategories (e.g. "Avtomobillər" for a Brand)
      }

      // Check children
      if (cat.children?.length) {
        const found = findCategoryInTree(cat.children, id);
        if (found) return found;
      }
    }
    return null;
  };

  const findSubCategoryById = (cats: any[], id: string): any => {
    for (const cat of cats) {
      const found = cat.subCategories?.find((sc: any) => sc.id === id);
      if (found) return found;
      if (cat.children?.length) {
        const deepFound = findSubCategoryById(cat.children, id);
        if (deepFound) return deepFound;
      }
    }
    return null;
  };

  const findRootCategoryInTree = (cats: any[], id: string): any => {
    if (!id) return null;
    const rootPool = cats.filter((c: any) => !c.slug?.includes('/'));
    const pool = rootPool.length > 0 ? rootPool : cats;

    const containsId = (node: any): boolean => {
      if (node.id === id) return true;
      if (node.subCategories?.some((sc: any) => sc.id === id)) return true;
      if (node.children?.some((ch: any) => containsId(ch))) return true;
      return false;
    };

    for (const rootCat of pool) {
      if (containsId(rootCat)) return rootCat;
    }
    return null;
  };

  const selectedCategoryId = localFilters.subCategoryId || localFilters.categoryId || '';
  const selectedCategory = findCategoryInTree(categories, selectedCategoryId);
  const selectedCategoryName = selectedCategory?.name || '';
  const selectedRootCategory = findRootCategoryInTree(categories, selectedCategoryId);

  // Find fields from the selected category or its parents
  const getCategoryFieldsWithParents = (cat: any): any[] => {
    if (!cat) return [];
    if (cat.categoryFields?.length) return cat.categoryFields;
    // If this level has no fields, check parent in the tree (requires categories tree to be comprehensive)
    // For now, if current cat has no fields, we try to find its parent in the tree
    if (cat.parentId) {
      const parent = findCategoryInTree(categories, cat.parentId);
      return getCategoryFieldsWithParents(parent);
    }
    return [];
  };

  const categoryFields = getCategoryFieldsWithParents(selectedCategory);

  const isDatingCategory =
    selectedCategory?.slug === 'tanisliq' ||
    selectedCategoryName === 'Tanışlıq' ||
    selectedCategoryName === 'Знакомства';
  const isJobsCategory =
    selectedRootCategory?.slug === 'is-elanlari' ||
    selectedRootCategory?.name === 'İş elanları' ||
    selectedRootCategory?.name === 'Вакансии' ||
    selectedCategory?.slug === 'vakansiyalar' ||
    selectedCategory?.slug === 'is-axtariram';
  const subCategoryFilterTitle = isDatingCategory
    ? (t('listings.datingType') || 'Tanışlıq növü')
    : isJobsCategory
      ? (t('listings.jobField') || 'Fəaliyyət sahəsi')
      : (t('listings.productCategory') || 'Məhsul kateqoriyası');

  const isExcludedDeliveryRoot = selectedRootCategory
    ? EXCLUDED_DELIVERY_ROOT_SLUGS.includes(selectedRootCategory.slug || '') ||
      EXCLUDED_DELIVERY_ROOT_NAMES.includes(selectedRootCategory.name || '')
    : false;

  const showPriceFilter = !isDatingCategory;
  const showDeliveryFilter = !isDatingCategory && !isExcludedDeliveryRoot && (!(localFilters.subCategoryId || localFilters.categoryId) || (selectedCategoryName && !EXCLUDED_DELIVERY_CATEGORIES.includes(selectedCategoryName)));
  const showConditionFilter = !isDatingCategory && !isExcludedDeliveryRoot && (!(localFilters.subCategoryId || localFilters.categoryId) || (selectedCategoryName && !EXCLUDED_DELIVERY_CATEGORIES.includes(selectedCategoryName)));
  const showSellerTypeFilter =
    !(localFilters.subCategoryId || localFilters.categoryId) ||
    ((selectedRootCategory
      ? !EXCLUDED_SELLER_TYPE_SLUGS.includes(selectedRootCategory.slug || '') &&
      !EXCLUDED_SELLER_TYPE_NAMES.includes(selectedRootCategory.name || '')
      : true) &&
      (selectedCategory
        ? !EXCLUDED_SELLER_TYPE_SLUGS.includes(selectedCategory.slug || '') &&
        !EXCLUDED_SELLER_TYPE_NAMES.includes(selectedCategory.name || '')
        : true));

  const sellerTypeLabel =
    localFilters.isStore === true
      ? t('listings.sellerStore')
      : localFilters.isStore === false
        ? t('listings.sellerPersonal')
        : t('listings.sellerAll');

  const resolvedSelectedSubCategoryName =
    selectedSubCategoryName ||
    subCategories.find((sc: any) => sc.id === localFilters.subCategoryId)?.name ||
    '';

  return (
    <div className="w-full">
      {!isMobile && (
        <div className="flex items-center justify-between pb-3 mt-4 border-t border-gray-100 pt-6">
          <span className="text-[13px] text-gray-400">
            {t('listings.filters')}
          </span>
          <button
            onClick={resetFilters}
            className="text-[13px] text-gray-400 hover:text-primary transition-colors"
          >
            {t('common.reset')}
          </button>
        </div>
      )}

      <div className={`space-y-5 ${isMobile ? '' : 'mt-2'}`}>
        {/* Price Range */}
        {showPriceFilter && (
          <>
            <div>
              <div
                className="flex items-center justify-between mb-3 cursor-pointer select-none"
                onClick={() => setIsPriceOpen(!isPriceOpen)}
              >
                <span className="text-[15px] text-[#212121]">{t('listings.price')}, ₼</span>
                <span className={`material-symbols-outlined !text-lg text-gray-400 transition-transform ${isPriceOpen ? '' : 'rotate-180'}`}>expand_less</span>
              </div>
              {isPriceOpen && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder={t('listings.minPrice')}
                    value={localFilters.minPrice || ''}
                    onChange={(e) => handleFilterChange('minPrice', e.target.value)}
                    className="w-full h-10 px-3 bg-[#f1f2f4] rounded-[10px] outline-none placeholder:text-gray-400 text-sm focus:ring-1 focus:ring-gray-300"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder={t('listings.maxPrice')}
                    value={localFilters.maxPrice || ''}
                    onChange={(e) => handleFilterChange('maxPrice', e.target.value)}
                    className="w-full h-10 px-3 bg-[#f1f2f4] rounded-[10px] outline-none placeholder:text-gray-400 text-sm focus:ring-1 focus:ring-gray-300"
                  />
                </div>
              )}
            </div>

            <div className="h-px bg-gray-100 my-4" />
          </>
        )}

        {/* City Filter */}
        <div>
          <div
            className="flex items-center justify-between mb-3 cursor-pointer select-none"
            onClick={() => setIsCityOpen(!isCityOpen)}
          >
            <span className="text-[15px] text-[#212121]">{t('listings.city')}</span>
            <span className={`material-symbols-outlined !text-lg text-gray-400 transition-transform ${isCityOpen ? '' : 'rotate-180'}`}>expand_less</span>
          </div>
          {isCityOpen && (
            <div className="pt-1">
              <Select
                value={cities.find(c => c.value === (localFilters as any).cityId) || cities[0]}
                onChange={(option) => handleFilterChange('cityId', option?.value === '' ? undefined : option?.value)}
                options={cities.length > 0 ? cities : [{ value: '', label: t('listings.allCities') }]}
                placeholder={t('listings.selectCity')}
                className="text-sm bg-[#f1f2f4] border-transparent focus:bg-white w-full rounded-[10px]"
              />
            </div>
          )}
        </div>

        <div className="h-px bg-gray-100 my-4" />

        {/* 3rd-level Subcategories Filter (tap.az style) */}
        {subCategories && subCategories.length > 0 && (
          <div>
            {isMobile && onOpenSubCategoryPicker ? (
              <div
                role="button"
                tabIndex={0}
                onClick={onOpenSubCategoryPicker}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenSubCategoryPicker();
                  }
                }}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#f1f2f4] rounded-[12px] cursor-pointer active:bg-gray-200 transition-colors"
              >
                <div className="min-w-0 flex-1 text-left">
                  {localFilters.subCategoryId && resolvedSelectedSubCategoryName ? (
                    <>
                      <div className="text-[11px] text-gray-500 leading-tight">
                        {subCategoryFilterTitle}
                      </div>
                      <div className="text-[14px] font-semibold text-[#212121] truncate mt-0.5">
                        {resolvedSelectedSubCategoryName}
                      </div>
                    </>
                  ) : (
                    <span className="text-[14px] text-[#212121]">
                      {subCategoryFilterTitle}
                    </span>
                  )}
                </div>
                {localFilters.subCategoryId ? (
                  <button
                    type="button"
                    aria-label={t('common.reset')}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onSubCategorySelect) {
                        onSubCategorySelect(null);
                      } else {
                        handleFilterChange('subCategoryId', '');
                      }
                    }}
                    className="w-6 h-6 rounded-full bg-white text-gray-500 hover:text-gray-700 flex items-center justify-center shrink-0 shadow-sm"
                  >
                    <span className="material-symbols-outlined !text-[15px]">close</span>
                  </button>
                ) : (
                  <span className="material-symbols-outlined !text-lg text-gray-400 shrink-0">expand_more</span>
                )}
              </div>
            ) : (
              <>
                <div
                  className="flex items-center justify-between mb-3 cursor-pointer select-none"
                  onClick={() => setIsSubCategoriesOpen(!isSubCategoriesOpen)}
                >
                  <span className="text-[15px] text-[#212121]">
                    {subCategoryFilterTitle}
                  </span>
                  <span className={`material-symbols-outlined !text-lg text-gray-400 transition-transform ${isSubCategoriesOpen ? '' : 'rotate-180'}`}>expand_less</span>
                </div>
                {isSubCategoriesOpen && (
                  <div>
                    {subCategories.length > 6 && (
                      <input
                        type="text"
                        placeholder={t('listings.searchPlaceholder') || 'Axtarış'}
                        value={subCategorySearch}
                        onChange={(e) => setSubCategorySearch(e.target.value)}
                        className="w-full h-10 px-3 mb-3 bg-[#f1f2f4] rounded-[10px] outline-none placeholder:text-gray-400 text-sm focus:ring-1 focus:ring-gray-300"
                      />
                    )}
                    <div className="max-h-[280px] overflow-y-auto space-y-1.5 pr-1">
                      {subCategories
                        .filter((sc: any) =>
                          !subCategorySearch.trim() ||
                          (sc.name || '').toLowerCase().includes(subCategorySearch.trim().toLowerCase())
                        )
                        .map((sc: any) => {
                          const isSelected = localFilters.subCategoryId === sc.id;
                          return (
                            <RadioOptionRow
                              key={sc.id}
                              selected={isSelected}
                              label={sc.name}
                              onClick={() => {
                                if (onSubCategorySelect) {
                                  onSubCategorySelect(isSelected ? null : sc);
                                } else {
                                  handleFilterChange('subCategoryId', isSelected ? undefined : sc.id);
                                }
                              }}
                            />
                          );
                        })}
                    </div>
                  </div>
                )}
              </>
            )}
            <div className="h-px bg-gray-100 my-4" />
          </div>
        )}

        {/* Condition */}
        {showConditionFilter && (
          <div>
            {isMobile ? (
              <div>
                <div className="text-[15px] text-[#212121] mb-3">{t('listings.condition')}</div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleFilterChange('condition', undefined)}
                    className={`px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors ${!localFilters.condition
                      ? 'bg-[#607afb] text-white'
                      : 'bg-[#f1f2f4] text-[#212121]'
                      }`}
                  >
                    {t('listings.allConditions')}
                  </button>
                  {PRODUCT_CONDITIONS.map(c => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => handleFilterChange('condition', c.value)}
                      className={`px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors ${localFilters.condition === c.value
                        ? 'bg-[#607afb] text-white'
                        : 'bg-[#f1f2f4] text-[#212121]'
                        }`}
                    >
                      {c.value === 'new' ? t('listings.conditionNew') : t('listings.conditionUsed')}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <div
                  className="flex items-center justify-between mb-3 cursor-pointer select-none"
                  onClick={() => setIsConditionOpen(!isConditionOpen)}
                >
                  <span className="text-[15px] text-[#212121]">{t('listings.condition')}</span>
                  <span className={`material-symbols-outlined !text-lg text-gray-400 transition-transform ${isConditionOpen ? '' : 'rotate-180'}`}>expand_less</span>
                </div>
                {isConditionOpen && (
                  <div className="space-y-1.5 pt-1">
                    <RadioOptionRow
                      selected={!localFilters.condition}
                      label={t('listings.allConditions')}
                      onClick={() => handleFilterChange('condition', undefined)}
                    />
                    {PRODUCT_CONDITIONS.map(c => (
                      <RadioOptionRow
                        key={c.value}
                        selected={localFilters.condition === c.value}
                        label={c.value === 'new' ? t('listings.conditionNew') : t('listings.conditionUsed')}
                        onClick={() => handleFilterChange('condition', c.value)}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
            <div className="h-px bg-gray-100 my-4" />
          </div>
        )}

        {/* Dynamic Fields */}
        {categoryFields.map((field: any) => {
          const fType = (field.fieldType || '').toLowerCase();
          const isDependent = fType === 'dependent_select' || fType === 'dependentselect';
          let options: any[] = [];

          try {
            const isRu = language === 'ru';
            const rawJson = (isRu && field.optionsJsonRu) ? field.optionsJsonRu : field.optionsJson;
            if (rawJson) {
              const parsed = JSON.parse(rawJson);
              if (isDependent) {
                // For dependent select, we need to match the selected category (e.g. Brand)
                const selectedSubCatId = localFilters.subCategoryId;
                if (selectedSubCatId) {
                  const selectedSubCat = findSubCategoryById(categories, selectedSubCatId);
                  if (selectedSubCat) {
                    // Match by the localized name of the category
                    const brandName = (isRu && selectedSubCat.nameRu ? selectedSubCat.nameRu : selectedSubCat.name).trim().toLowerCase();
                    const keys = Object.keys(parsed);
                    const matchingKey = keys.find(k => k.trim().toLowerCase() === brandName);
                    options = matchingKey ? parsed[matchingKey] : [];

                    if (options.length === 0 && Array.isArray(parsed)) {
                      const brandEntry = parsed.find((b: any) => {
                        const bName = (b.brand || '').trim().toLowerCase();
                        return bName === brandName;
                      });
                      options = brandEntry ? (brandEntry.models || []) : [];
                    }
                  }
                } else {
                  options = [];
                }
              } else {
                options = Array.isArray(parsed) ? parsed : [];
              }
            } else if (fType === 'checkbox') {
              options = [t('common.yes'), t('common.no')];
            }
          } catch (e) {
            console.error('Error parsing dynamic field options:', e);
          }

          if (isDependent && options.length === 0 && !localFilters.subCategoryId) {
            return null;
          }

          if (
            (selectedCategoryName === 'Nömrələr və SIM-kartlar' || selectedCategory?.slug === 'nomreler-ve-sim-kartlar') &&
            (field.name === 'Telefon nömrəsi' || field.nameRu === 'Номер телефона')
          ) {
            return null;
          }

          const isOpen = openDynamicFields[field.id] ?? true;
          const fieldName = (language === 'ru' && field.nameRu ? field.nameRu : field.name);

          const selectOptions: SelectOption[] = [
            { value: '', label: t('listings.allFilter') },
            ...options.map((opt: string) => {
              // Map Yes/No labels to boolean strings
              let val = opt;
              if (fType === 'checkbox') {
                if (opt === t('common.yes')) val = 'true';
                else if (opt === t('common.no')) val = 'false';
              }
              return { value: val, label: opt };
            })
          ];

          return (
            <div key={field.id}>
              <div
                className="flex items-center justify-between mb-3 cursor-pointer select-none"
                onClick={() => setOpenDynamicFields(prev => ({ ...prev, [field.id]: !isOpen }))}
              >
                <span className="text-[15px] font-medium text-[#212121]">{fieldName}</span>
                <span className={`material-symbols-outlined !text-lg text-gray-400 transition-transform ${isOpen ? '' : 'rotate-180'}`}>expand_less</span>
              </div>
              {isOpen && (
                <div className="pt-1">
                  {fType === 'number' || fType === 'text' ? (
                    <input
                      type="text"
                      placeholder={fieldName}
                      value={localFilters.dynamicProperties?.[field.id] || ''}
                      onChange={(e) => handleDynamicPropertyChange(field.id, e.target.value)}
                      className="w-full h-10 px-3 bg-[#f1f2f4] rounded-[10px] outline-none placeholder:text-gray-400 text-sm focus:ring-1 focus:ring-gray-300"
                    />
                  ) : options.length > 5 || fType === 'select' || isDependent ? (
                    <Select
                      value={selectOptions.find(o => o.value === localFilters.dynamicProperties?.[field.id]) || selectOptions[0]}
                      onChange={(opt) => handleDynamicPropertyChange(field.id, opt?.value || undefined)}
                      options={selectOptions}
                      placeholder={t('common.select_placeholder', { name: fieldName })}
                      className="text-sm bg-[#f1f2f4] border-transparent focus:bg-white w-full rounded-[10px]"
                    />
                  ) : (
                    <div className="space-y-1.5">
                      <RadioOptionRow
                        selected={!localFilters.dynamicProperties?.[field.id]}
                        label={t('listings.allFilter')}
                        onClick={() => handleDynamicPropertyChange(field.id, undefined)}
                      />
                      {options.map((opt: string) => {
                        let val = opt;
                        if (fType === 'checkbox') {
                          if (opt === t('common.yes')) val = 'true';
                          else if (opt === t('common.no')) val = 'false';
                        }
                        return (
                          <RadioOptionRow
                            key={opt}
                            selected={localFilters.dynamicProperties?.[field.id] === val}
                            label={opt}
                            onClick={() => handleDynamicPropertyChange(field.id, val)}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
              <div className="h-px bg-gray-100 my-4" />
            </div>
          );
        })}

        {/* Dynamic Delivery Filter */}
        {showDeliveryFilter && (
          <div className="flex flex-col gap-3">
            {isMobile ? (
              <div>
                <div className="text-[15px] text-[#212121] mb-3">{t('listings.delivery')}</div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleFilterChange('isDeliverable', undefined)}
                    className={`px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors ${localFilters.isDeliverable === undefined
                      ? 'bg-[#607afb] text-white'
                      : 'bg-[#f1f2f4] text-[#212121]'
                      }`}
                  >
                    {t('listings.deliveryNotImportant')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFilterChange('isDeliverable', true)}
                    className={`px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors ${localFilters.isDeliverable === true
                      ? 'bg-[#607afb] text-white'
                      : 'bg-[#f1f2f4] text-[#212121]'
                      }`}
                  >
                    {t('common.yes')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFilterChange('isDeliverable', false)}
                    className={`px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors ${localFilters.isDeliverable === false
                      ? 'bg-[#607afb] text-white'
                      : 'bg-[#f1f2f4] text-[#212121]'
                      }`}
                  >
                    {t('common.no')}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div
                  className="flex items-center justify-between cursor-pointer select-none"
                  onClick={() => setIsDeliveryOpen(!isDeliveryOpen)}
                >
                  <span className="text-[15px] text-[#212121]">{t('listings.delivery')}</span>
                  <span className={`material-symbols-outlined !text-lg text-gray-400 transition-transform ${isDeliveryOpen ? '' : 'rotate-180'}`}>expand_less</span>
                </div>
                {isDeliveryOpen && (
                  <div className="flex flex-col gap-1.5 pt-1">
                    <RadioOptionRow
                      selected={localFilters.isDeliverable === undefined}
                      label={t('listings.deliveryNotImportant')}
                      onClick={() => handleFilterChange('isDeliverable', undefined)}
                    />
                    <RadioOptionRow
                      selected={localFilters.isDeliverable === true}
                      label={t('common.yes')}
                      onClick={() => handleFilterChange('isDeliverable', true)}
                    />
                    <RadioOptionRow
                      selected={localFilters.isDeliverable === false}
                      label={t('common.no')}
                      onClick={() => handleFilterChange('isDeliverable', false)}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Seller Type Filter (Satıcı növü) */}
        {showSellerTypeFilter && (
          <>
            {showDeliveryFilter && <div className="h-px bg-gray-100 my-4" />}
            <div className="flex flex-col gap-3">
              {isMobile ? (
                <div>
                  <div className="text-[15px] text-[#212121] mb-3">{t('listings.sellerType')}</div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleFilterChange('isStore', undefined)}
                      className={`px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors ${localFilters.isStore === undefined
                        ? 'bg-[#607afb] text-white'
                        : 'bg-[#f1f2f4] text-[#212121]'
                        }`}
                    >
                      {t('listings.sellerAll')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFilterChange('isStore', true)}
                      className={`px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors ${localFilters.isStore === true
                        ? 'bg-[#607afb] text-white'
                        : 'bg-[#f1f2f4] text-[#212121]'
                        }`}
                    >
                      {t('listings.sellerStore')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFilterChange('isStore', false)}
                      className={`px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors ${localFilters.isStore === false
                        ? 'bg-[#607afb] text-white'
                        : 'bg-[#f1f2f4] text-[#212121]'
                        }`}
                    >
                      {t('listings.sellerPersonal')}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div
                    className="flex items-center justify-between cursor-pointer select-none"
                    onClick={() => setIsSellerTypeOpen(!isSellerTypeOpen)}
                  >
                    <div className="flex flex-col">
                      <span className="text-[15px] text-[#212121]">{t('listings.sellerType')}</span>
                      <span className={`text-[12px] leading-tight mt-0.5 ${localFilters.isStore !== undefined ? 'text-[#607afb] font-medium' : 'text-gray-400'}`}>
                        {sellerTypeLabel}
                      </span>
                    </div>
                    <span className={`material-symbols-outlined !text-lg text-gray-400 transition-transform ${isSellerTypeOpen ? '' : 'rotate-180'}`}>expand_less</span>
                  </div>
                  {isSellerTypeOpen && (
                    <div className="flex flex-col gap-1.5 pt-1">
                      <RadioOptionRow
                        selected={localFilters.isStore === undefined}
                        label={t('listings.sellerAll')}
                        onClick={() => handleFilterChange('isStore', undefined)}
                      />
                      <RadioOptionRow
                        selected={localFilters.isStore === true}
                        label={t('listings.sellerStore')}
                        onClick={() => handleFilterChange('isStore', true)}
                      />
                      <RadioOptionRow
                        selected={localFilters.isStore === false}
                        label={t('listings.sellerPersonal')}
                        onClick={() => handleFilterChange('isStore', false)}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}

        {/* Action Buttons removed for Auto-Apply */}
      </div>
    </div>
  );
}
