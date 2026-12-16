'use client';

import { Suspense, useEffect, useState, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Container } from '@/components/layout';
import FilterPanel from '@/components/features/filters/FilterPanel';
import PhoneNumberSearchFilter from '@/components/features/filters/PhoneNumberSearchFilter';
import ProductGrid from '@/components/features/products/ProductGrid';
import { SearchFilters, Product, Category } from '@/types';
import { SORT_OPTIONS, ROUTES } from '@/constants';
import Select, { SelectOption } from '@/components/ui/Select';
import { adService } from '@/services/ad.service';
import { AdListItem } from '@/types/api';
import { getImageUrl, generateSlug, getCategorySortOrder } from '@/lib/utils';
import Modal from '@/components/ui/Modal';
import { Button } from '@/components/ui';
import { useScrollDirection } from '@/hooks/useScrollDirection';
import { useLanguage } from '@/contexts/LanguageContext';

function findCategoryName(items: any[], id: string): string | null {
  for (const item of items) {
    if (item.id === id) {
      return item.name;
    }
    if (item.children && item.children.length > 0) {
      const found = findCategoryName(item.children, id);
      if (found) return found;
    }
    if (item.subCategories && item.subCategories.length > 0) {
      const found = findCategoryName(item.subCategories, id);
      if (found) return found;
    }
  }
  return null;
}

export default function ListingsContent({
  initialFilters,
  seoPage,
  initialCategoryName,
  initialSubCategoryName
}: {
  initialFilters?: Partial<SearchFilters>;
  seoPage?: any;
  initialCategoryName?: string;
  initialSubCategoryName?: string;
}) {
  const router = useRouter();
  const { t, language } = useLanguage();
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [vipProducts, setVipProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [totalElements, setTotalElements] = useState(0);

  const isHeaderVisible = useScrollDirection();

  const [loading, setLoading] = useState(true);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [isSortOpen, setIsSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (sortRef.current && !sortRef.current.contains(event.target as Node)) {
        setIsSortOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const carouselRef = useRef<HTMLDivElement>(null);
  const [showLeftScroll, setShowLeftScroll] = useState(false);
  const [showRightScroll, setShowRightScroll] = useState(true);

  const observer = useRef<IntersectionObserver | null>(null);
  const lastElementRef = useCallback((node: HTMLDivElement | null) => {
    if (loading || loadingMore) return;
    if (observer.current) observer.current.disconnect();
    observer.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) {
        setPage(prev => prev + 1);
      }
    });
    if (node) observer.current.observe(node);
  }, [loading, loadingMore, hasMore]);

  const [filters, setFilters] = useState<SearchFilters>({
    query: searchParams.get('q') || initialFilters?.query || '',
    categoryId: searchParams.get('categoryId') || initialFilters?.categoryId || '',
    subCategoryId: searchParams.get('subCategoryId') || initialFilters?.subCategoryId || '',
    minPrice: searchParams.get('minPrice') ? Number(searchParams.get('minPrice')) : initialFilters?.minPrice,
    maxPrice: searchParams.get('maxPrice') ? Number(searchParams.get('maxPrice')) : initialFilters?.maxPrice,
    cityId: searchParams.get('cityId') || initialFilters?.cityId || undefined,
    condition: (searchParams.get('condition') as any) || initialFilters?.condition || undefined,
    sortBy: searchParams.get('sortBy') || initialFilters?.sortBy || 'latest',
    isDeliverable: searchParams.get('delivery') === 'true' ? true : (searchParams.get('delivery') === 'false' ? false : initialFilters?.isDeliverable),
    isStore: searchParams.get('isStore') === 'true' ? true : (searchParams.get('isStore') === 'false' ? false : initialFilters?.isStore),
    phoneNumberPattern: searchParams.get('phoneNumberPattern') || initialFilters?.phoneNumberPattern || undefined,
    userId: searchParams.get('userId') || initialFilters?.userId || undefined,
    seoPageId: initialFilters?.seoPageId || undefined,
    dynamicProperties: {
      ...initialFilters?.dynamicProperties,
      ...Object.fromEntries(
        Array.from(searchParams.entries())
          .filter(([key]) => key.startsWith('p[') && key.endsWith(']'))
          .map(([key, value]) => [key.substring(2, key.length - 1), value])
      )
    },
  });

  const getActiveCategoryTitle = () => {
    if (seoPage) return seoPage.titleH1;

    if (filters.subCategoryId) {
      const name = findCategoryName(categories, filters.subCategoryId);
      if (name) return name;
      if (initialSubCategoryName) return initialSubCategoryName;
    }

    if (filters.categoryId) {
      const name = findCategoryName(categories, filters.categoryId);
      if (name) return name;
      if (initialCategoryName) return initialCategoryName;
    }

    return t('listings.allCategories');
  };

  // Sync state when URL params or initialFilters change
  useEffect(() => {
    const currentQ = searchParams.get('q') || '';
    const currentCat = searchParams.get('categoryId') || initialFilters?.categoryId || '';
    const currentSubCat = searchParams.get('subCategoryId') || initialFilters?.subCategoryId || '';
    const currentMin = searchParams.get('minPrice') ? Number(searchParams.get('minPrice')) : initialFilters?.minPrice;
    const currentMax = searchParams.get('maxPrice') ? Number(searchParams.get('maxPrice')) : initialFilters?.maxPrice;
    const currentCity = searchParams.get('cityId') || initialFilters?.cityId || undefined;
    const currentCondition = (searchParams.get('condition') as any) || initialFilters?.condition || undefined;
    const currentSort = searchParams.get('sortBy') || initialFilters?.sortBy || 'latest';
    const currentDelivery = searchParams.get('delivery') === 'true' ? true : (searchParams.get('delivery') === 'false' ? false : initialFilters?.isDeliverable);
    const currentIsStore = searchParams.get('isStore') === 'true' ? true : (searchParams.get('isStore') === 'false' ? false : initialFilters?.isStore);
    const currentPhoneNumberPattern = searchParams.get('phoneNumberPattern') || initialFilters?.phoneNumberPattern || undefined;
    const currentUser = searchParams.get('userId') || initialFilters?.userId || undefined;
    const currentSeoPageId = initialFilters?.seoPageId || undefined;

    const currentDynamic = {
      ...initialFilters?.dynamicProperties,
      ...Object.fromEntries(
        Array.from(searchParams.entries())
          .filter(([key]) => key.startsWith('p[') && key.endsWith(']'))
          .map(([key, value]) => [key.substring(2, key.length - 1), value])
      )
    };

    const newFilters: SearchFilters = {
      query: currentQ,
      categoryId: currentCat,
      subCategoryId: currentSubCat,
      minPrice: currentMin,
      maxPrice: currentMax,
      cityId: currentCity,
      condition: currentCondition,
      sortBy: currentSort,
      isDeliverable: currentDelivery,
      isStore: currentIsStore,
      phoneNumberPattern: currentPhoneNumberPattern,
      dynamicProperties: currentDynamic,
      userId: currentUser,
      seoPageId: currentSeoPageId,
    };

    // Deep comparison to prevent infinite loops
    const hasChanged = JSON.stringify(newFilters) !== JSON.stringify(filters);

    if (hasChanged) {
      setFilters(newFilters);
      setPage(1);
      setProducts([]);
    }
  }, [searchParams, initialFilters, filters]);

  const handleCarouselScroll = () => {
    if (carouselRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = carouselRef.current;
      setShowLeftScroll(scrollLeft > 0);
      setShowRightScroll(Math.round(scrollLeft + clientWidth) < scrollWidth);
    }
  };

  const scrollCarousel = (direction: 'left' | 'right') => {
    if (carouselRef.current) {
      const scrollAmount = direction === 'left' ? -300 : 300;
      carouselRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    handleCarouselScroll();
    window.addEventListener('resize', handleCarouselScroll);
    return () => window.removeEventListener('resize', handleCarouselScroll);
  }, [categories, filters.categoryId, filters.subCategoryId]);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setCategoriesLoading(true);
        const tree = await adService.getCategoryTree();
        if (tree && tree.length > 0) {
          const ICONS: Record<string, string> = {
            'Elektronika': 'devices',
            'Nəqliyyat': 'directions_car',
            'Ev və bağ üçün': 'chair',
            'Ehtiyat hissələri və aksesuarlar (avto)': 'build',
            'Daşınmaz əmlak': 'home',
            'Xidmətlər və biznes': 'home_repair_service',
            'Şəxsi əşyalar': 'watch',
            'Hobbi və asudə': 'sports_esports',
            'Uşaq aləmi': 'stroller',
            'Heyvanlar': 'pets',
            'İş elanları': 'work',
            'Məktəblilər üçün': 'school',
            'Mağazalar': 'store',
          };

          const LOCAL_IMAGES: Record<string, string> = {
            'Elektronika': '/category-images/elektronika_cat.png',
            'Nəqliyyat': '/category-images/neqliyyat_cat.png',
            'Ev və bağ üçün': '/category-images/ev_ve_bag_ucun_cat.png',
            'Daşınmaz əmlak': '/category-images/dasinmaz_emlak_cat.png',
            'Xidmətlər və biznes': '/category-images/xidmetler_ve_biznes_cat.png',
            'Şəxsi əşyalar': '/category-images/sexsi_esyalar_cat.png',
            'Hobbi və asudə': '/category-images/hobbi_ve_asude_cat.png',
            'Uşaq aləmi': '/category-images/usaq_alemi_cat.png',
            'Heyvanlar': '/category-images/heyvanlar_cat.png',
            'İş elanları': '/category-images/is_elanlari_cat.png',
            'Ehtiyat hissələri və aksesuarlar (avto)': '/category-images/ehtiyyat_hisseleri_ve_aksesuarlar_avto_cat.png',
            'Məktəblilər üçün': '/category-images/mektebliler_ucun_cat.png',
            'Telefonlar': '/category-images/telefonlar_cat.png',
            'Məişət texnikası': '/category-images/meiset_texnikasi_cat.png',
            'Mağazalar': '/category-images/magazalar.png'
          };

          const mapped = tree.map((cat: any) => ({
            id: cat.id,
            name: language === 'ru' && cat.nameRu ? cat.nameRu : cat.name,
            icon: ICONS[cat.name] || 'category',
            image: LOCAL_IMAGES[cat.name] || getImageUrl(cat.imageUrl),
            slug: generateSlug(cat.name),
            isParent: true,
            categoryFields: cat.categoryFields || [],
            subCategories: cat.subCategories?.map((sc: any) => ({
              ...sc,
              slug: sc.slug || generateSlug(sc.name),
              name: language === 'ru' && sc.nameRu ? sc.nameRu : sc.name,
              parentSlug: generateSlug(cat.name),
              image: getImageUrl(sc.imageUrl),
              isParent: false
            })) || [],
            children: cat.children?.map((child: any) => ({
              id: child.id,
              name: language === 'ru' && child.nameRu ? child.nameRu : child.name,
              slug: generateSlug(child.name),
              image: LOCAL_IMAGES[child.name] || getImageUrl(child.imageUrl),
              parentId: cat.id,
              parentSlug: generateSlug(cat.name),
              isParent: false,
              categoryFields: child.categoryFields || [],
              subCategories: child.subCategories?.map((sc: any) => ({
                ...sc,
                slug: sc.slug || generateSlug(sc.name),
                name: language === 'ru' && sc.nameRu ? sc.nameRu : sc.name,
                parentSlug: `${generateSlug(cat.name)}/${generateSlug(child.name)}`,
                image: getImageUrl(sc.imageUrl),
                isParent: false
              })) || [],
              children: child.children?.map((gc: any) => ({
                id: gc.id,
                name: language === 'ru' && gc.nameRu ? gc.nameRu : gc.name,
                slug: generateSlug(gc.name),
                image: getImageUrl(gc.imageUrl),
                parentId: child.id,
                parentSlug: `${generateSlug(cat.name)}/${generateSlug(child.name)}`,
                isParent: false,
                categoryFields: gc.categoryFields || [],
                subCategories: gc.subCategories?.map((sc: any) => ({
                  ...sc,
                  slug: sc.slug || generateSlug(sc.name),
                  name: language === 'ru' && sc.nameRu ? sc.nameRu : sc.name,
                  parentSlug: `${generateSlug(cat.name)}/${generateSlug(child.name)}/${generateSlug(gc.name)}`,
                  image: getImageUrl(sc.imageUrl),
                  isParent: false
                })) || []
              })) || []
            })) || []
          }));
          const extraCategories: any[] = [];

          // 1. Telefonlar under Elektronika
          const electronics = tree.find((c: any) => c.name === 'Elektronika');
          const phones = electronics?.children?.find((c: any) => c.name === 'Telefonlar');
          if (electronics && phones) {
            extraCategories.push({
              id: phones.id,
              name: language === 'ru' && phones.nameRu ? phones.nameRu : phones.name,
              icon: 'smartphone',
              image: LOCAL_IMAGES['Telefonlar'] || getImageUrl(phones.imageUrl),
              slug: `${generateSlug(electronics.name)}/${generateSlug(phones.name)}`,
              isParent: true,
              categoryFields: phones.categoryFields || [],
              subCategories: phones.subCategories?.map((sc: any) => ({
                ...sc,
                slug: sc.slug || generateSlug(sc.name),
                name: language === 'ru' && sc.nameRu ? sc.nameRu : sc.name,
                parentSlug: `${generateSlug(electronics.name)}/${generateSlug(phones.name)}`,
                image: getImageUrl(sc.imageUrl),
                isParent: false
              })) || [],
              children: []
            });
          }

          // 2. Məişət texnikası under Ev və bağ üçün
          const evVeBag = tree.find((c: any) => c.name === 'Ev və bağ üçün');
          const meiset = evVeBag?.children?.find((c: any) => c.name === 'Məişət texnikası');
          if (evVeBag && meiset) {
            extraCategories.push({
              id: meiset.id,
              name: language === 'ru' && meiset.nameRu ? meiset.nameRu : meiset.name,
              icon: 'local_laundry_service',
              image: LOCAL_IMAGES['Məişət texnikası'] || getImageUrl(meiset.imageUrl),
              slug: `${generateSlug(evVeBag.name)}/${generateSlug(meiset.name)}`,
              isParent: true,
              categoryFields: meiset.categoryFields || [],
              subCategories: meiset.subCategories?.map((sc: any) => ({
                ...sc,
                slug: sc.slug || generateSlug(sc.name),
                name: language === 'ru' && sc.nameRu ? sc.nameRu : sc.name,
                parentSlug: `${generateSlug(evVeBag.name)}/${generateSlug(meiset.name)}`,
                image: getImageUrl(sc.imageUrl),
                isParent: false
              })) || [],
              children: []
            });
          }

          const allCategories = [...mapped, ...extraCategories];
          allCategories.sort((a, b) => getCategorySortOrder(a) - getCategorySortOrder(b));

          setCategories(allCategories);
        }
      } catch (e) {
      } finally {
        setCategoriesLoading(false);
      }
    };
    fetchCategories();
  }, [language]);

  useEffect(() => {
    const fetchVipAds = async () => {
      try {
        const ads = await adService.getVipAds({
          categoryId: filters.categoryId,
          subCategoryId: filters.subCategoryId,
          minPrice: filters.minPrice,
          maxPrice: filters.maxPrice,
          search: filters.query,
          cityId: filters.cityId,
          isNew: filters.condition === 'new' ? true : (filters.condition === 'used' ? false : undefined),
          isDeliverable: filters.isDeliverable,
          isStore: filters.isStore,
          phoneNumberPattern: filters.phoneNumberPattern,
          userId: filters.userId,
          seoPageId: filters.seoPageId,
          ...Object.fromEntries(
            Object.entries(filters.dynamicProperties || {}).map(([id, val]) => [`p[${id}]`, val])
          )
        } as any);
        const mappedProducts: Product[] = ads.map((item: AdListItem) => ({
          id: item.id.toString(),
          title: item.title,
          pinCode: item.pinCode,
          parentCategorySlug: item.parentCategorySlug,
          childCategorySlug: item.childCategorySlug,
          description: item.description ?? '',
          price: item.price,
          currency: '₼',
          images: item.image ? [getImageUrl(item.image)] : [],
          category: {
            id: item.categoryId ?? '0',
            name: language === 'ru' && item.categoryRu ? item.categoryRu : (item.category ?? 'Unknown'),
            slug: item.parentCategorySlug || (item.category ? generateSlug(item.category) : 'unknown')
          },
          subCategory: item.childCategorySlug ? {
            id: item.subCategoryId ?? '0',
            name: '',
            slug: item.childCategorySlug
          } : undefined,
          location: { id: '0', city: item.city ?? 'Bakı', cityRu: item.cityRu, region: '', country: 'Azerbaijan' },
          seller: { id: '0', name: item.fullName ?? 'User', email: item.email ?? '', createdAt: new Date(), isVerified: false },
          condition: item.isNew ? 'new' : 'used',
          status: (item.status ?? 'active').toLowerCase() as any,
          viewCount: item.viewCount ?? 0,
          favoriteCount: 0,
          createdAt: new Date(item.createdDate),
          updatedAt: new Date(item.createdDate),
          isPremium: item.isPremium,
          isFeatured: item.isVip,
          isBoosted: item.isBoosted,
          isFavourite: item.isFavourite,
          store: item.isStore ? {
            id: '',
            name: item.storeName || item.fullName || 'Mağaza',
            logo: item.storeLogoUrl ? getImageUrl(item.storeLogoUrl) : undefined,
            slug: item.storeSlug
          } : undefined,
        }));
        setVipProducts(mappedProducts);
      } catch (error) {
        console.error('Error fetching vip ads:', error);
      }
    };
    fetchVipAds();
  }, [filters, language]);

  useEffect(() => {
    const fetchAds = async () => {
      try {
        if (page === 1) setLoading(true);
        else setLoadingMore(true);

        const paged = await adService.getAllAds({
          pageNumber: page,
          pageSize: 20,
          minPrice: filters.minPrice,
          maxPrice: filters.maxPrice,
          search: filters.query,
          categoryId: filters.categoryId,
          subCategoryId: filters.subCategoryId,
          cityId: filters.cityId,
          isNew: filters.condition === 'new' ? true : (filters.condition === 'used' ? false : undefined),
          isDeliverable: filters.isDeliverable,
          isStore: filters.isStore,
          phoneNumberPattern: filters.phoneNumberPattern,
          sortBy: filters.sortBy !== 'latest' ? filters.sortBy : undefined,
          userId: filters.userId,
          seoPageId: filters.seoPageId,
          ...Object.fromEntries(
            Object.entries(filters.dynamicProperties || {}).map(([id, val]) => [`p[${id}]`, val])
          )
        });
        const items: AdListItem[] = paged.data ?? [];
        setTotalElements(paged.totalCount ?? 0);

        const mappedProducts: Product[] = items.map((item: AdListItem) => ({
          id: item.id.toString(),
          title: item.title,
          pinCode: item.pinCode,
          parentCategorySlug: item.parentCategorySlug,
          childCategorySlug: item.childCategorySlug,
          description: item.description ?? '',
          price: item.price,
          currency: '₼',
          images: item.image ? [getImageUrl(item.image)] : [],
          category: {
            id: item.categoryId ?? '0',
            name: language === 'ru' && item.categoryRu ? item.categoryRu : (item.category ?? 'Unknown'),
            slug: item.parentCategorySlug || (item.category ? generateSlug(item.category) : 'unknown')
          },
          subCategory: item.childCategorySlug ? {
            id: item.subCategoryId ?? '0',
            name: '',
            slug: item.childCategorySlug
          } : undefined,
          location: { id: '0', city: item.city ?? 'Bakı', cityRu: item.cityRu, region: '', country: 'Azerbaijan' },
          seller: { id: '0', name: item.fullName ?? 'User', email: item.email ?? '', createdAt: new Date(), isVerified: false },
          condition: item.isNew ? 'new' : 'used',
          status: (item.status ?? 'active').toLowerCase() as any,
          viewCount: item.viewCount ?? 0,
          favoriteCount: 0,
          createdAt: new Date(item.createdDate),
          updatedAt: new Date(item.createdDate),
          isPremium: item.isPremium,
          isFeatured: item.isVip,
          isBoosted: item.isBoosted,
          isFavourite: item.isFavourite,
          store: item.isStore ? {
            id: '',
            name: item.storeName || item.fullName || 'Mağaza',
            logo: item.storeLogoUrl ? getImageUrl(item.storeLogoUrl) : undefined,
            slug: item.storeSlug
          } : undefined,
        }));

        if (page === 1) {
          setProducts(mappedProducts);
        } else {
          setProducts(prev => [...prev, ...mappedProducts]);
        }

        setHasMore((paged.totalPages ?? 0) > page);
      } catch (error) {
        console.error('Error fetching ads:', error);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    };

    fetchAds();
  }, [filters, page, language]);

  const handleFilterChange = (newFilters: SearchFilters) => {
    const params = new URLSearchParams(searchParams.toString());
    if (newFilters.query) params.set('q', newFilters.query); else params.delete('q');
    if (newFilters.categoryId) params.set('categoryId', newFilters.categoryId); else params.delete('categoryId');
    if (newFilters.subCategoryId) params.set('subCategoryId', newFilters.subCategoryId); else params.delete('subCategoryId');
    if (newFilters.minPrice) params.set('minPrice', newFilters.minPrice.toString()); else params.delete('minPrice');
    if (newFilters.maxPrice) params.set('maxPrice', newFilters.maxPrice.toString()); else params.delete('maxPrice');
    if (newFilters.cityId) params.set('cityId', newFilters.cityId); else params.delete('cityId');
    if (newFilters.condition) params.set('condition', newFilters.condition); else params.delete('condition');
    if (newFilters.sortBy) params.set('sortBy', newFilters.sortBy); else params.delete('sortBy');
    if (newFilters.userId) params.set('userId', newFilters.userId); else params.delete('userId');
    if (newFilters.isDeliverable === true) params.set('delivery', 'true');
    else if (newFilters.isDeliverable === false) params.set('delivery', 'false');
    else params.delete('delivery');
    if (newFilters.isStore === true) params.set('isStore', 'true');
    else if (newFilters.isStore === false) params.set('isStore', 'false');
    else params.delete('isStore');
    if (newFilters.phoneNumberPattern) params.set('phoneNumberPattern', newFilters.phoneNumberPattern);
    else params.delete('phoneNumberPattern');

    // Clean dynamic properties from searchParams first
    Array.from(params.keys()).forEach(key => {
      if (key.startsWith('p[')) params.delete(key);
    });

    if (newFilters.dynamicProperties) {
      Object.entries(newFilters.dynamicProperties).forEach(([id, val]) => {
        if (val) params.set(`p[${id}]`, val);
      });
    }

    // Use the current pathname to maintain clean URLs if possible, or fallback to /elanlar
    const pathname = window.location.pathname;
    const isElanlarPath = pathname.startsWith('/elanlar');
    const basePath = isElanlarPath ? pathname : '/elanlar';

    const newPath = `${basePath}?${params.toString()}`;
    router.push(newPath);
  };

  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [isPriceModalOpen, setIsPriceModalOpen] = useState(false);
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [isSortModalOpen, setIsSortModalOpen] = useState(false);
  const [isConditionModalOpen, setIsConditionModalOpen] = useState(false);
  const [isDeliveryModalOpen, setIsDeliveryModalOpen] = useState(false);
  const [isSellerTypeModalOpen, setIsSellerTypeModalOpen] = useState(false);
  const [isSubCategoryModalOpen, setIsSubCategoryModalOpen] = useState(false);
  const [subCategoryPickerMode, setSubCategoryPickerMode] = useState<'pill' | 'drawer'>('pill');
  const [subCategorySearch, setSubCategorySearch] = useState('');
  const [citySearch, setCitySearch] = useState('');
  const [draftFilters, setDraftFilters] = useState<SearchFilters>(filters);
  const [draftMinPrice, setDraftMinPrice] = useState<string>('');
  const [draftMaxPrice, setDraftMaxPrice] = useState<string>('');
  const [cities, setCities] = useState<any[]>([]);

  useEffect(() => {
    if (isMobileFilterOpen || isSubCategoryModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isMobileFilterOpen, isSubCategoryModalOpen]);

  const openMobileFilterDrawer = () => {
    setDraftFilters(filters);
    setIsMobileFilterOpen(true);
  };

  const openPriceModal = () => {
    setDraftMinPrice(filters.minPrice ? String(filters.minPrice) : '');
    setDraftMaxPrice(filters.maxPrice ? String(filters.maxPrice) : '');
    setIsPriceModalOpen(true);
  };

  const openCityModal = () => {
    setCitySearch('');
    setIsCityModalOpen(true);
  };

  const openSubCategoryPicker = (mode: 'pill' | 'drawer') => {
    setSubCategoryPickerMode(mode);
    setSubCategorySearch('');
    setIsSubCategoryModalOpen(true);
  };

  useEffect(() => {
    const fetchCities = async () => {
      try {
        const fetched = await adService.getCities();
        setCities(fetched);
      } catch (e) { }
    };
    fetchCities();
  }, [language]);

  const getCityLabel = () => {
    if (!filters.cityId) return t('listings.city');
    const cityIdStr = filters.cityId.toString();
    const city = cities.find(c => c.id.toString() === cityIdStr);
    return (language === 'ru' && city?.nameRu ? city.nameRu : city?.name) || t('listings.city');
  };

  const getPriceLabel = () => {
    if (!filters.minPrice && !filters.maxPrice) return t('listings.price');
    if (filters.minPrice && filters.maxPrice) return `${filters.minPrice} - ${filters.maxPrice} ₼`;
    if (filters.minPrice) return `${t('listings.minPrice')} ${filters.minPrice} ₼`;
    return `${t('listings.maxPrice')} ${filters.maxPrice} ₼`;
  };

  // Resolve active category hierarchy (prefer root categories over shortcut duplicates like Telefonlar/Meiset)
  let activeLevel0: any = null;
  let activeLevel1: any = null;
  let activeLevel2: any = null;

  const rootCategories = categories.filter((c: any) => !c.slug?.includes('/'));
  const searchPool: any[] = rootCategories.length > 0 ? rootCategories : categories;

  if (filters.categoryId) {
    for (const cat of searchPool) {
      if (cat.id === filters.categoryId) {
        activeLevel0 = cat;
        break;
      }
      const childMatch = cat.children?.find((ch: any) => ch.id === filters.categoryId);
      if (childMatch) {
        activeLevel0 = cat;
        activeLevel1 = childMatch;
        break;
      }
      for (const child of (cat.children || [])) {
        const gcMatch = child.children?.find((gc: any) => gc.id === filters.categoryId);
        if (gcMatch) {
          activeLevel0 = cat;
          activeLevel1 = child;
          activeLevel2 = gcMatch;
          break;
        }
      }
      if (activeLevel0) break;
    }
  } else if (filters.subCategoryId) {
    for (const cat of searchPool) {
      if (cat.subCategories?.some((sc: any) => sc.id === filters.subCategoryId)) {
        activeLevel0 = cat;
        break;
      }
      const childMatch = cat.children?.find((ch: any) =>
        ch.id === filters.subCategoryId || ch.subCategories?.some((sc: any) => sc.id === filters.subCategoryId)
      );
      if (childMatch) {
        activeLevel0 = cat;
        activeLevel1 = childMatch;
        break;
      }
      for (const child of (cat.children || [])) {
        const gcMatch = child.children?.find((gc: any) =>
          gc.id === filters.subCategoryId || gc.subCategories?.some((sc: any) => sc.id === filters.subCategoryId)
        );
        if (gcMatch) {
          activeLevel0 = cat;
          activeLevel1 = child;
          activeLevel2 = gcMatch;
          break;
        }
      }
      if (activeLevel0) break;
    }
  }

  const activeSubCategories: any[] =
    (activeLevel2?.subCategories?.length ? activeLevel2.subCategories : null) ||
    (activeLevel1?.subCategories?.length ? activeLevel1.subCategories : null) ||
    (activeLevel0 && (!activeLevel0.children || activeLevel0.children.length === 0) && activeLevel0.subCategories?.length
      ? activeLevel0.subCategories
      : []);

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

  const EXCLUDED_SELLER_TYPE_SLUGS = [
    'is-elanlari',
    'dasinmaz-emlak',
    'xidmetler-ve-biznes',
    'tanisliq'
  ];

  const activeCategoryNameForRules = activeLevel1?.name || activeLevel0?.name || '';
  const isDatingCategory = activeLevel1?.slug === 'tanisliq' || activeLevel0?.slug === 'tanisliq';
  const isJobsCategory =
    activeLevel0?.slug === 'is-elanlari' ||
    activeLevel1?.slug === 'vakansiyalar' ||
    activeLevel1?.slug === 'is-axtariram';
  const isExcludedDeliveryRoot = activeLevel0
    ? EXCLUDED_DELIVERY_ROOT_SLUGS.includes(activeLevel0.slug || '')
    : false;
  const showPriceFilter = !isDatingCategory;
  const showDeliveryFilter = !isDatingCategory && !isExcludedDeliveryRoot && (!(filters.subCategoryId || filters.categoryId) || (activeCategoryNameForRules && !EXCLUDED_DELIVERY_CATEGORIES.includes(activeCategoryNameForRules)));
  const showConditionFilter = !isDatingCategory && !isExcludedDeliveryRoot && (!(filters.subCategoryId || filters.categoryId) || (activeCategoryNameForRules && !EXCLUDED_DELIVERY_CATEGORIES.includes(activeCategoryNameForRules)));
  const showSellerTypeFilter =
    !(filters.subCategoryId || filters.categoryId) ||
    ((activeLevel0 ? !EXCLUDED_SELLER_TYPE_SLUGS.includes(activeLevel0.slug) : true) &&
      (activeLevel1 ? !EXCLUDED_SELLER_TYPE_SLUGS.includes(activeLevel1.slug) : true));
  const isSimCardsCategory = activeLevel1?.slug === 'nomreler-ve-sim-kartlar' || activeLevel0?.slug === 'nomreler-ve-sim-kartlar';
  const subCategoryFilterTitle = isDatingCategory
    ? (t('listings.datingType') || 'Tanışlıq növü')
    : isJobsCategory
      ? (t('listings.jobField') || 'Fəaliyyət sahəsi')
      : (t('listings.productCategory') || 'Məhsul kateqoriyası');

  const selectedSubCategory = filters.subCategoryId
    ? activeSubCategories.find((sc: any) => sc.id === filters.subCategoryId)
    : null;
  const selectedSubCategoryLabel = selectedSubCategory?.name || (filters.subCategoryId ? initialSubCategoryName : '') || '';

  const draftSelectedSubCategory = draftFilters.subCategoryId
    ? activeSubCategories.find((sc: any) => sc.id === draftFilters.subCategoryId)
    : null;
  const draftSelectedSubCategoryLabel =
    draftSelectedSubCategory?.name ||
    (draftFilters.subCategoryId && draftFilters.subCategoryId === filters.subCategoryId ? initialSubCategoryName : '') ||
    '';

  const activeFilterCount =
    (filters.minPrice || filters.maxPrice ? 1 : 0) +
    (filters.cityId ? 1 : 0) +
    (filters.subCategoryId ? 1 : 0) +
    (filters.condition ? 1 : 0) +
    (filters.isDeliverable !== undefined ? 1 : 0) +
    (filters.isStore !== undefined ? 1 : 0) +
    Object.values(filters.dynamicProperties || {}).filter(v => v !== undefined && v !== '').length;

  const resolveSubCategoryTargetPath = (subCat: any | null, params: URLSearchParams) => {
    if (subCat) {
      if (subCat.parentSlug && subCat.slug) {
        return `/elanlar/${subCat.parentSlug}/${subCat.slug}`;
      }
      if (activeLevel0 && activeLevel1) {
        return `/elanlar/${activeLevel0.slug}/${activeLevel1.slug}/${subCat.slug || generateSlug(subCat.name)}`;
      }
      params.set('subCategoryId', subCat.id);
      return window.location.pathname;
    }
    if (activeLevel0 && activeLevel1) {
      return `/elanlar/${activeLevel0.slug}/${activeLevel1.slug}`;
    }
    if (activeLevel0) {
      return `/elanlar/${activeLevel0.slug}`;
    }
    return '/elanlar';
  };

  const applyMobileDrawerFilters = () => {
    const params = new URLSearchParams(searchParams.toString());
    if (draftFilters.query) params.set('q', draftFilters.query); else params.delete('q');
    if (draftFilters.minPrice) params.set('minPrice', draftFilters.minPrice.toString()); else params.delete('minPrice');
    if (draftFilters.maxPrice) params.set('maxPrice', draftFilters.maxPrice.toString()); else params.delete('maxPrice');
    if (draftFilters.cityId) params.set('cityId', draftFilters.cityId); else params.delete('cityId');
    if (draftFilters.condition) params.set('condition', draftFilters.condition); else params.delete('condition');
    if (draftFilters.sortBy) params.set('sortBy', draftFilters.sortBy); else params.delete('sortBy');
    if (draftFilters.userId) params.set('userId', draftFilters.userId); else params.delete('userId');
    if (draftFilters.isDeliverable === true) params.set('delivery', 'true');
    else if (draftFilters.isDeliverable === false) params.set('delivery', 'false');
    else params.delete('delivery');
    if (draftFilters.isStore === true) params.set('isStore', 'true');
    else if (draftFilters.isStore === false) params.set('isStore', 'false');
    else params.delete('isStore');
    if (draftFilters.phoneNumberPattern) params.set('phoneNumberPattern', draftFilters.phoneNumberPattern);
    else params.delete('phoneNumberPattern');

    Array.from(params.keys()).forEach(key => {
      if (key.startsWith('p[')) params.delete(key);
    });
    if (draftFilters.dynamicProperties) {
      Object.entries(draftFilters.dynamicProperties).forEach(([id, val]) => {
        if (val) params.set(`p[${id}]`, val);
      });
    }

    let targetPath = window.location.pathname.startsWith('/elanlar') ? window.location.pathname : '/elanlar';
    if (draftFilters.subCategoryId !== filters.subCategoryId) {
      params.delete('categoryId');
      params.delete('subCategoryId');
      const nextSubCat = draftFilters.subCategoryId
        ? activeSubCategories.find((sc: any) => sc.id === draftFilters.subCategoryId) || null
        : null;
      targetPath = resolveSubCategoryTargetPath(nextSubCat, params);
    }

    const qs = params.toString();
    router.push(qs ? `${targetPath}?${qs}` : targetPath);
    setIsMobileFilterOpen(false);
  };

  const handleSubCategorySelect = (subCat: any | null) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('categoryId');
    params.delete('subCategoryId');
    Array.from(params.keys()).forEach(key => {
      if (key.startsWith('p[')) params.delete(key);
    });

    let targetPath = '/elanlar';
    if (subCat) {
      if (subCat.parentSlug && subCat.slug) {
        targetPath = `/elanlar/${subCat.parentSlug}/${subCat.slug}`;
      } else if (activeLevel0 && activeLevel1) {
        targetPath = `/elanlar/${activeLevel0.slug}/${activeLevel1.slug}/${subCat.slug || generateSlug(subCat.name)}`;
      } else {
        params.set('subCategoryId', subCat.id);
        targetPath = window.location.pathname;
      }
    } else {
      if (activeLevel0 && activeLevel1) {
        targetPath = `/elanlar/${activeLevel0.slug}/${activeLevel1.slug}`;
      } else if (activeLevel0) {
        targetPath = `/elanlar/${activeLevel0.slug}`;
      }
    }

    const qs = params.toString();
    router.push(qs ? `${targetPath}?${qs}` : targetPath);
  };

  let showTopCarousel = false;
  let carouselItems: any[] = [];
  let carouselBackHref: string | null = null;

  if (!filters.categoryId && !filters.subCategoryId) {
    showTopCarousel = true;
    carouselItems = categories;
  } else if (activeLevel0 && !activeLevel1 && !filters.subCategoryId && (activeLevel0.children?.length || 0) > 0) {
    showTopCarousel = true;
    carouselItems = activeLevel0.children;
    carouselBackHref = '/elanlar';
  }

  return (
    <div className="bg-white min-h-screen pb-20">
      <Container className="pt-3 sm:pt-6 pb-8 px-3 sm:px-6">
        <div className="mb-3 sm:mb-4">
          {!showTopCarousel && activeLevel0 && (
            <Link
              href={activeLevel1 ? `/elanlar/${activeLevel0.slug}` : '/elanlar'}
              className="lg:hidden inline-flex items-center gap-1 text-[13px] text-gray-500 hover:text-[#607afb] transition-colors mb-2"
            >
              <span className="material-symbols-outlined !text-[18px]">chevron_left</span>
              <span>{activeLevel1 ? activeLevel0.name : t('listings.allCategories')}</span>
            </Link>
          )}
          <div className="flex items-center justify-between mb-3 sm:mb-6">
            <h1 className="text-[17px] sm:text-[20px] font-bold text-[#212121] tracking-tight flex items-center min-w-0 gap-1">
              <span className="truncate" title={getActiveCategoryTitle()}>
                {getActiveCategoryTitle()}
              </span>
              <span className="text-[#999] font-normal text-[13px] sm:text-[15px] flex-shrink-0">
                ({totalElements})
              </span>
            </h1>
            {/* Mobile Filter Toggle Button */}
            <button
              onClick={openMobileFilterDrawer}
              className={`lg:hidden flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors shrink-0 ${activeFilterCount > 0
                ? 'bg-[#607afb]/10 text-[#607afb] border border-[#607afb]/30'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
            >
              <span className="material-symbols-outlined !text-[18px]">tune</span>
              <span>{t('listings.filter')}</span>
              {activeFilterCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#607afb] text-white text-[11px] font-bold flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Phone Number Pattern Search (Nömrələr və SIM-kartlar only) */}
        {isSimCardsCategory && (
          <div className="lg:hidden">
            <PhoneNumberSearchFilter
              value={filters.phoneNumberPattern}
              onSearch={(pattern) => handleFilterChange({ ...filters, phoneNumberPattern: pattern })}
            />
          </div>
        )}

        {/* STICKY MOBILE BAR */}
        <div className={`z-[91] bg-white/95 backdrop-blur-md sticky lg:relative transition-all duration-300 ease-in-out -mx-3 px-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 pt-1 pb-1 mb-1 sm:pt-2 sm:pb-2 sm:mb-2 top-[112px] sm:top-[116px] lg:top-auto lg:!translate-y-0 lg:!opacity-100 lg:!pointer-events-auto ${isHeaderVisible
          ? 'translate-y-0 opacity-100 pointer-events-auto'
          : '-translate-y-[150px] opacity-0 pointer-events-none'
          }`}>
          {(categoriesLoading || showTopCarousel) && (
            <div className="relative group lg:mb-0 mb-3">
              {showLeftScroll && (
                <button
                  onClick={() => scrollCarousel('left')}
                  className="absolute left-0 top-11 -translate-y-1/2 z-10 hidden lg:flex items-center justify-center w-10 h-10 bg-white rounded-full shadow-md border border-gray-100 hover:bg-gray-50 transition-colors"
                  aria-label={t('listings.slideLeft')}>
                  <span className="material-symbols-outlined !text-[#212121]">chevron_left</span>
                </button>
              )}

              <div
                ref={carouselRef}
                onScroll={handleCarouselScroll}
                className="flex overflow-x-auto overscroll-x-contain scrollbar-hide gap-2 sm:gap-3 pb-1.5 sm:pb-2 items-start scroll-smooth"
              >
                {categoriesLoading ? (
                  Array.from({ length: 10 }).map((_, i) => (
                    <div key={i} className="flex flex-col items-center gap-1.5 sm:gap-[10px] flex-shrink-0 w-16 sm:w-[88px] animate-pulse">
                      <div className="w-16 h-16 sm:w-[88px] sm:h-[88px] bg-gray-100 rounded-2xl"></div>
                      <div className="h-2.5 w-12 sm:w-16 bg-gray-100 rounded"></div>
                    </div>
                  ))
                ) : (
                  <>
                    {carouselBackHref && (
                      <Link href={carouselBackHref} key="back-button" className="group flex flex-col items-center gap-1.5 sm:gap-[10px] flex-shrink-0 w-16 sm:w-[88px]">
                        <div className="flex items-center justify-center w-16 h-16 sm:w-[88px] sm:h-[88px] bg-[#f1f2f4] rounded-2xl group-hover:bg-[#e9e9eb] transition-colors">
                          <span className="material-symbols-outlined !text-[24px] sm:!text-[32px] text-[#212121] transition-colors">
                            arrow_back
                          </span>
                        </div>
                        <span className="text-[10px] sm:text-[13px] text-[#212121] text-center leading-[1.3] px-0.5">
                          {t('listings.back')}
                        </span>
                      </Link>
                    )}

                    {carouselItems.map((item: any) => {
                      const isActive = filters.categoryId === item.id || filters.subCategoryId === item.id;

                      let href = '/elanlar';
                      if (item.parentSlug && item.slug) {
                        href = `/elanlar/${item.parentSlug}/${item.slug}`;
                      } else if (item.slug) {
                        href = `/elanlar/${item.slug}`;
                      } else {
                        href = `/elanlar?categoryId=${item.id}`;
                      }

                      return (
                        <Link
                          href={href}
                          key={item.id}
                          className="group flex flex-col items-center gap-1.5 sm:gap-[10px] flex-shrink-0 w-16 sm:w-[88px]"
                        >
                          <div className={`flex items-center justify-center w-16 h-16 sm:w-[88px] sm:h-[88px] rounded-2xl transition-colors overflow-hidden ${isActive ? 'bg-[#607afb]/10 ring-2 ring-[#607afb]/20' : 'bg-[#f1f2f4] group-hover:bg-[#e9e9eb]'} p-1 sm:p-0`}>
                            {item.image ? (
                              <img
                                src={item.image}
                                alt={item.name}
                                className="w-full h-full object-contain p-2 sm:p-3 group-hover:scale-105 transition-all duration-500"
                              />
                            ) : (
                              <span className={`material-symbols-outlined !text-[24px] sm:!text-[32px] transition-colors ${isActive ? 'text-[#607afb]' : 'text-[#212121]'}`}>
                                {item.icon || 'category'}
                              </span>
                            )}
                          </div>
                          <span className={`text-[10px] sm:text-[13px] text-center leading-[1.3] px-0.5 line-clamp-2 ${isActive ? 'text-[#607afb] font-bold' : 'text-[#212121]'}`}>
                            {item.name}
                          </span>
                        </Link>
                      );
                    })}
                  </>
                )}
              </div>

              {showRightScroll && (
                <button
                  onClick={() => scrollCarousel('right')}
                  className="absolute right-0 top-11 -translate-y-1/2 z-10 hidden lg:flex items-center justify-center w-10 h-10 bg-white rounded-full shadow-md border border-gray-100 hover:bg-gray-50 transition-colors"
                  aria-label={t('listings.slideRight')}>
                  <span className="material-symbols-outlined !text-[#212121]">chevron_right</span>
                </button>
              )}
            </div>
          )}

          {/* Mobile Filter Pills Row - Tap.az style */}
          <div className="lg:hidden flex items-center gap-2 overflow-x-auto overscroll-x-contain scrollbar-hide py-0.5">
            {/* Price pill */}
            {showPriceFilter && (
              <div
                role="button"
                tabIndex={0}
                onClick={openPriceModal}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPriceModal(); } }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${filters.minPrice || filters.maxPrice
                  ? 'bg-[#607afb] text-white'
                  : 'bg-[#f1f3f7] text-[#212121] hover:bg-gray-200'
                  }`}
              >
                <span>{getPriceLabel()}</span>
                {filters.minPrice || filters.maxPrice ? (
                  <button
                    type="button"
                    aria-label={t('common.reset')}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleFilterChange({ ...filters, minPrice: undefined, maxPrice: undefined });
                    }}
                    className="w-4 h-4 rounded-full bg-white text-[#607afb] flex items-center justify-center ml-0.5"
                  >
                    <span className="material-symbols-outlined !text-[13px] font-bold">close</span>
                  </button>
                ) : (
                  <span className="material-symbols-outlined !text-[18px] opacity-70">expand_more</span>
                )}
              </div>
            )}

            {/* Product Category (3rd-level Subcategory) pill */}
            {activeSubCategories.length > 0 && (
              <div
                role="button"
                tabIndex={0}
                onClick={() => openSubCategoryPicker('pill')}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSubCategoryPicker('pill'); } }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${filters.subCategoryId
                  ? 'bg-[#607afb] text-white'
                  : 'bg-[#f1f3f7] text-[#212121] hover:bg-gray-200'
                  }`}
              >
                <span className="max-w-[160px] truncate">
                  {filters.subCategoryId && selectedSubCategoryLabel
                    ? selectedSubCategoryLabel
                    : subCategoryFilterTitle}
                </span>
                {filters.subCategoryId ? (
                  <button
                    type="button"
                    aria-label={t('common.reset')}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSubCategorySelect(null);
                    }}
                    className="w-4 h-4 rounded-full bg-white text-[#607afb] flex items-center justify-center ml-0.5"
                  >
                    <span className="material-symbols-outlined !text-[13px] font-bold">close</span>
                  </button>
                ) : (
                  <span className="material-symbols-outlined !text-[18px] opacity-70">expand_more</span>
                )}
              </div>
            )}

            {/* Condition pill */}
            {showConditionFilter && (
              <div
                role="button"
                tabIndex={0}
                onClick={() => setIsConditionModalOpen(true)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setIsConditionModalOpen(true); } }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${filters.condition
                  ? 'bg-[#607afb] text-white'
                  : 'bg-[#f1f3f7] text-[#212121] hover:bg-gray-200'
                  }`}
              >
                <span>
                  {filters.condition === 'new'
                    ? t('listings.conditionNew')
                    : filters.condition === 'used'
                      ? t('listings.conditionUsed')
                      : t('listings.condition')}
                </span>
                {filters.condition ? (
                  <button
                    type="button"
                    aria-label={t('common.reset')}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleFilterChange({ ...filters, condition: undefined });
                    }}
                    className="w-4 h-4 rounded-full bg-white text-[#607afb] flex items-center justify-center ml-0.5"
                  >
                    <span className="material-symbols-outlined !text-[13px] font-bold">close</span>
                  </button>
                ) : (
                  <span className="material-symbols-outlined !text-[18px] opacity-70">expand_more</span>
                )}
              </div>
            )}

            {/* Delivery pill */}
            {showDeliveryFilter && (
              <div
                role="button"
                tabIndex={0}
                onClick={() => setIsDeliveryModalOpen(true)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setIsDeliveryModalOpen(true); } }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${filters.isDeliverable !== undefined
                  ? 'bg-[#607afb] text-white'
                  : 'bg-[#f1f3f7] text-[#212121] hover:bg-gray-200'
                  }`}
              >
                <span>
                  {filters.isDeliverable === true
                    ? `${t('listings.delivery')}: ${t('common.yes')}`
                    : filters.isDeliverable === false
                      ? `${t('listings.delivery')}: ${t('common.no')}`
                      : t('listings.delivery')}
                </span>
                {filters.isDeliverable !== undefined ? (
                  <button
                    type="button"
                    aria-label={t('common.reset')}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleFilterChange({ ...filters, isDeliverable: undefined });
                    }}
                    className="w-4 h-4 rounded-full bg-white text-[#607afb] flex items-center justify-center ml-0.5"
                  >
                    <span className="material-symbols-outlined !text-[13px] font-bold">close</span>
                  </button>
                ) : (
                  <span className="material-symbols-outlined !text-[18px] opacity-70">expand_more</span>
                )}
              </div>
            )}

            {/* Seller Type pill (Satıcı növü) */}
            {showSellerTypeFilter && (
              <div
                role="button"
                tabIndex={0}
                onClick={() => setIsSellerTypeModalOpen(true)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setIsSellerTypeModalOpen(true); } }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${filters.isStore !== undefined
                  ? 'bg-[#607afb] text-white'
                  : 'bg-[#f1f3f7] text-[#212121] hover:bg-gray-200'
                  }`}
              >
                <span>
                  {filters.isStore === true
                    ? t('listings.sellerStore')
                    : filters.isStore === false
                      ? t('listings.sellerPersonal')
                      : t('listings.sellerType')}
                </span>
                {filters.isStore !== undefined ? (
                  <button
                    type="button"
                    aria-label={t('common.reset')}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleFilterChange({ ...filters, isStore: undefined });
                    }}
                    className="w-4 h-4 rounded-full bg-white text-[#607afb] flex items-center justify-center ml-0.5"
                  >
                    <span className="material-symbols-outlined !text-[13px] font-bold">close</span>
                  </button>
                ) : (
                  <span className="material-symbols-outlined !text-[18px] opacity-70">expand_more</span>
                )}
              </div>
            )}

            {/* City pill */}
            <div
              role="button"
              tabIndex={0}
              onClick={openCityModal}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCityModal(); } }}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${filters.cityId
                ? 'bg-[#607afb] text-white'
                : 'bg-[#f1f3f7] text-[#212121] hover:bg-gray-200'
                }`}
            >
              <span>{getCityLabel()}</span>
              {filters.cityId ? (
                <button
                  type="button"
                  aria-label={t('common.reset')}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleFilterChange({ ...filters, cityId: undefined });
                  }}
                  className="w-4 h-4 rounded-full bg-white text-[#607afb] flex items-center justify-center ml-0.5"
                >
                  <span className="material-symbols-outlined !text-[13px] font-bold">close</span>
                </button>
              ) : (
                <span className="material-symbols-outlined !text-[18px] opacity-70">expand_more</span>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Count + Sort Row */}
        <div className="lg:hidden flex items-center justify-between py-2 mb-2">
          <span className="text-[13px] text-gray-500">
            {totalElements} {t('listings.ads').toLowerCase()}
          </span>
          <button
            type="button"
            onClick={() => setIsSortModalOpen(true)}
            className={`flex items-center gap-1 text-[13px] font-medium transition-colors ${filters.sortBy !== 'latest' && filters.sortBy !== undefined
              ? 'text-[#607afb]'
              : 'text-[#212121]'
              }`}
          >
            <span className="material-symbols-outlined !text-[17px]">swap_vert</span>
            <span>
              {filters.sortBy === 'cheap'
                ? t('listings.sortByCheap')
                : filters.sortBy === 'expensive'
                  ? t('listings.sortByExpensive')
                  : t('listings.sortByDate')}
            </span>
          </button>
        </div>

        {seoPage && seoPage.contentTop && (
          <div
            className="mb-6 p-4 sm:p-5 bg-gray-50 rounded-2xl border border-gray-100 prose max-w-none text-sm text-gray-700 dark:text-gray-300"
            dangerouslySetInnerHTML={{ __html: seoPage.contentTop }}
          />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-x-8 gap-y-8 items-start mt-2 sm:mt-6">
          <aside className="lg:col-span-1 hidden lg:block sticky top-24 w-full pl-0.5 pr-2 pb-8 max-h-[calc(100vh-6rem)] overflow-y-auto">
            <div className="mb-6">
              {categoriesLoading ? (
                <>
                  <h3 className="text-[#212121] font-bold text-[15px] mb-3">{t('listings.allCategories')}</h3>
                  <ul className="space-y-[10px] pl-2">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <li key={i} className="animate-pulse flex items-center gap-2">
                        <div className="h-4 w-3/4 bg-gray-100 rounded"></div>
                      </li>
                    ))}
                  </ul>
                </>
              ) : activeLevel0 && activeLevel1 ? (
                <div>
                  <Link
                    href="/elanlar"
                    className="flex items-center gap-1 text-[13px] text-gray-500 hover:text-[#607afb] transition-colors mb-2 group/back"
                  >
                    <span className="material-symbols-outlined !text-[18px] transition-transform group-hover/back:-translate-x-0.5">
                      chevron_left
                    </span>
                    <span>{t('listings.allCategories')}</span>
                  </Link>
                  <Link
                    href={`/elanlar/${activeLevel0.slug}`}
                    className="flex items-center gap-1 text-[13px] text-gray-500 hover:text-[#607afb] transition-colors mb-2.5 group/back"
                  >
                    <span className="material-symbols-outlined !text-[18px] transition-transform group-hover/back:-translate-x-0.5">
                      chevron_left
                    </span>
                    <span>{activeLevel0.name}</span>
                  </Link>
                  <div className="mb-2 pl-2">
                    {filters.subCategoryId ? (
                      <Link
                        href={`/elanlar/${activeLevel0.slug}/${activeLevel1.slug}`}
                        className="text-[14.5px] text-[#212121] hover:text-[#607afb] font-bold block transition-colors"
                      >
                        {activeLevel1.name}
                      </Link>
                    ) : (
                      <span className="text-[14.5px] text-[#212121] font-bold block">
                        {activeLevel1.name}
                      </span>
                    )}
                  </div>
                  {activeLevel1.children && activeLevel1.children.length > 0 && (
                    <ul className="space-y-[10px] pl-3 border-l border-gray-100 ml-1.5 mt-2">
                      {activeLevel1.children.map((item: any) => {
                        const isActive = item.id === (activeLevel2?.id || filters.categoryId || '');
                        return (
                          <li key={item.id}>
                            <Link
                              href={`/elanlar/${item.parentSlug}/${item.slug}`}
                              className={`text-[13.5px] hover:text-[#607afb] transition-colors block py-0.5 ${isActive ? 'text-[#607afb] font-semibold' : 'text-[#4e4e4e]'}`}
                            >
                              {item.name}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : activeLevel0 ? (
                <div>
                  <Link
                    href="/elanlar"
                    className="flex items-center gap-1 text-[13px] text-gray-500 hover:text-[#607afb] transition-colors mb-3 group/back"
                  >
                    <span className="material-symbols-outlined !text-[18px] transition-transform group-hover/back:-translate-x-0.5">
                      chevron_left
                    </span>
                    <span>{t('listings.allCategories')}</span>
                  </Link>
                  <div className="mb-2.5">
                    <span className="text-[14.5px] text-[#212121] font-bold block mb-1">
                      {activeLevel0.name}
                    </span>
                  </div>
                  {activeLevel0.children && activeLevel0.children.length > 0 && (
                    <ul className="space-y-[10px] pl-3 border-l border-gray-100 ml-1.5">
                      {activeLevel0.children.map((item: any) => {
                        const isActive = item.id === filters.categoryId;
                        return (
                          <li key={item.id}>
                            <Link
                              href={`/elanlar/${item.parentSlug}/${item.slug}`}
                              className={`text-[13.5px] hover:text-[#607afb] transition-colors block py-0.5 ${isActive ? 'text-[#607afb] font-semibold' : 'text-[#4e4e4e]'}`}
                            >
                              {item.name}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : (
                <div>
                  <h3 className="text-[#212121] font-bold text-[15px] mb-3">{t('listings.allCategories')}</h3>
                  <ul className="space-y-[10px] pl-2">
                    {categories.map(c => {
                      const isParentSelected = filters.categoryId === c.id;
                      return (
                        <li key={c.id}>
                          <Link href={`/elanlar/${c.slug}`} className={`text-[14px] hover:text-[#607afb] transition-colors ${isParentSelected ? 'text-[#607afb] font-bold' : 'text-[#4e4e4e]'}`}>
                            {c.name}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
            <FilterPanel
              filters={filters}
              onFilterChange={handleFilterChange}
              categories={categories}
              subCategories={activeSubCategories}
              onSubCategorySelect={handleSubCategorySelect}
            />
          </aside>

          <div className="lg:col-span-3">
            {/* Desktop Phone Number Pattern Search (Nömrələr və SIM-kartlar only) */}
            {isSimCardsCategory && (
              <div className="hidden lg:block">
                <PhoneNumberSearchFilter
                  value={filters.phoneNumberPattern}
                  onSearch={(pattern) => handleFilterChange({ ...filters, phoneNumberPattern: pattern })}
                />
              </div>
            )}

            <div className="hidden lg:flex items-center mb-3 sm:mb-6">
              <div className="relative" ref={sortRef}>
                <button
                  onClick={() => setIsSortOpen(!isSortOpen)}
                  className={`flex items-center gap-2 px-[14px] py-[8px] bg-white border rounded-xl hover:bg-gray-50 transition-colors cursor-pointer text-[#212121] select-none text-[14px] ${isSortOpen ? 'border-gray-400 shadow-sm bg-gray-50' : 'border-gray-200'}`}
                >
                  <span className={`material-symbols-outlined !text-[18px] transition-colors ${filters.sortBy !== 'latest' && filters.sortBy !== undefined ? 'text-[#607afb]' : 'text-gray-500'}`}>
                    sort
                  </span>
                  <span className="pt-px">
                    {filters.sortBy === 'cheap' ? t('listings.sortByCheap') : filters.sortBy === 'expensive' ? t('listings.sortByExpensive') : t('listings.sortByDate')}
                  </span>
                  <span className={`material-symbols-outlined !text-[18px] text-gray-400 transition-transform ${isSortOpen ? 'rotate-180' : ''}`}>
                    expand_more
                  </span>
                </button>

                {isSortOpen && (
                  <div className="absolute top-full left-0 mt-2 w-[200px] bg-white rounded-xl shadow-[0_4px_20px_rgba(0,0,0,0.08)] py-1.5 z-50 border border-gray-100 flex flex-col">
                    <button
                      onClick={() => { handleFilterChange({ ...filters, sortBy: 'latest' }); setIsSortOpen(false); }}
                      className={`w-full text-left px-4 py-2.5 hover:bg-[#f1f2f4] text-[14px] transition-colors flex items-center justify-between ${filters.sortBy === 'latest' || filters.sortBy === undefined ? 'text-[#607afb] font-medium' : 'text-[#212121]'}`}
                    >
                      {t('listings.sortByDate')}
                      {(filters.sortBy === 'latest' || filters.sortBy === undefined) && <span className="material-symbols-outlined !text-[18px]">check</span>}
                    </button>
                    <button
                      onClick={() => { handleFilterChange({ ...filters, sortBy: 'cheap' }); setIsSortOpen(false); }}
                      className={`w-full text-left px-4 py-2.5 hover:bg-[#f1f2f4] text-[14px] transition-colors flex items-center justify-between ${filters.sortBy === 'cheap' ? 'text-[#607afb] font-medium' : 'text-[#212121]'}`}
                    >
                      {t('listings.sortByCheap')}
                      {filters.sortBy === 'cheap' && <span className="material-symbols-outlined !text-[18px]">check</span>}
                    </button>
                    <button
                      onClick={() => { handleFilterChange({ ...filters, sortBy: 'expensive' }); setIsSortOpen(false); }}
                      className={`w-full text-left px-4 py-2.5 hover:bg-[#f1f2f4] text-[14px] transition-colors flex items-center justify-between ${filters.sortBy === 'expensive' ? 'text-[#607afb] font-medium' : 'text-[#212121]'}`}
                    >
                      {t('listings.sortByExpensive')}
                      {filters.sortBy === 'expensive' && <span className="material-symbols-outlined !text-[18px]">check</span>}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {vipProducts.length > 0 && page === 1 && (
              <div className="mb-6 sm:mb-10">
                <div className="flex items-end justify-between mb-[14px]">
                  <h2 className="text-[16px] text-[#212121] font-normal">{t('listings.vipAds')}</h2>
                  <Link href="/elanlar/vip" className="text-[14px] text-[#0057e6] hover:underline">
                    {t('listings.allAds')}
                  </Link>
                </div>
                <ProductGrid
                  products={vipProducts}
                  emptyMessage=""
                />
              </div>
            )}

            {loading && page === 1 ? (
              <div className="flex justify-center items-center py-20">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#607afb]"></div>
              </div>
            ) : (
              <>
                <div className="mb-[14px]">
                  <h2 className="text-[16px] text-[#212121] font-normal">{t('listings.ads')}</h2>
                </div>
                <ProductGrid products={products} />
                <div ref={lastElementRef} className="h-10 mt-8" />
                {loadingMore && (
                  <div className="flex justify-center items-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#607afb]"></div>
                  </div>
                )}
              </>
            )}

            {seoPage && (seoPage.titleH2 || seoPage.contentBottom) && (
              <div className="mt-12 pt-8 border-t border-gray-100 space-y-4">
                {seoPage.titleH2 && (
                  <h2 className="text-lg sm:text-xl font-bold text-gray-900">{seoPage.titleH2}</h2>
                )}
                {seoPage.contentBottom && (
                  <div
                    className="prose max-w-none text-sm text-gray-600 leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: seoPage.contentBottom }}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </Container>

      {/* Price Filter Modal */}
      <Modal
        isOpen={isPriceModalOpen}
        onClose={() => setIsPriceModalOpen(false)}
        title={t('listings.price')}
      >
        <div className="p-4 sm:p-0">
          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-gray-500 ml-1">{t('listings.minimum')}</label>
              <input
                type="number"
                inputMode="numeric"
                placeholder={t('listings.minPrice')}
                value={draftMinPrice}
                onChange={(e) => setDraftMinPrice(e.target.value)}
                className="w-full h-12 px-4 bg-gray-50 rounded-xl outline-none border border-transparent focus:border-primary/20 focus:bg-white transition-all"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-gray-500 ml-1">{t('listings.maximum')}</label>
              <input
                type="number"
                inputMode="numeric"
                placeholder={t('listings.maxPrice')}
                value={draftMaxPrice}
                onChange={(e) => setDraftMaxPrice(e.target.value)}
                className="w-full h-12 px-4 bg-gray-50 rounded-xl outline-none border border-transparent focus:border-primary/20 focus:bg-white transition-all"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            {(draftMinPrice || draftMaxPrice) && (
              <Button
                variant="outline"
                className="h-12 px-5 rounded-xl font-semibold"
                onClick={() => {
                  setDraftMinPrice('');
                  setDraftMaxPrice('');
                  handleFilterChange({ ...filters, minPrice: undefined, maxPrice: undefined });
                  setIsPriceModalOpen(false);
                }}
              >
                {t('common.reset')}
              </Button>
            )}
            <Button
              className="flex-1 h-12 rounded-xl font-bold"
              onClick={() => {
                handleFilterChange({
                  ...filters,
                  minPrice: draftMinPrice ? Number(draftMinPrice) : undefined,
                  maxPrice: draftMaxPrice ? Number(draftMaxPrice) : undefined
                });
                setIsPriceModalOpen(false);
              }}
            >
              {t('listings.showResults')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* City Filter Modal */}
      <Modal
        isOpen={isCityModalOpen}
        onClose={() => setIsCityModalOpen(false)}
        title={t('listings.city')}
      >
        <div className="flex-1 flex flex-col overflow-hidden">
          {cities.length > 8 && (
            <div className="px-4 sm:px-0 pb-3">
              <div className="relative">
                <span className="material-symbols-outlined !text-[18px] text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2">search</span>
                <input
                  type="text"
                  placeholder={t('listings.searchPlaceholder') || 'Axtarış'}
                  value={citySearch}
                  onChange={(e) => setCitySearch(e.target.value)}
                  className="w-full h-10 pl-10 pr-8 bg-[#f1f2f4] rounded-xl outline-none placeholder:text-gray-400 text-sm focus:ring-1 focus:ring-gray-300"
                />
                {citySearch && (
                  <button
                    type="button"
                    onClick={() => setCitySearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <span className="material-symbols-outlined !text-[18px]">close</span>
                  </button>
                )}
              </div>
            </div>
          )}
          <div className="flex-1 overflow-y-auto p-4 sm:p-0 space-y-1">
            {!citySearch.trim() && (
              <button
                onClick={() => { handleFilterChange({ ...filters, cityId: undefined }); setIsCityModalOpen(false); }}
                className={`w-full text-left px-4 py-3 rounded-xl transition-colors ${!filters.cityId ? 'bg-primary/5 text-primary font-bold' : 'hover:bg-gray-50 text-gray-700'}`}
              >
                {t('listings.allCities')}
              </button>
            )}
            {cities
              .filter(city => {
                if (!citySearch.trim()) return true;
                const name = (language === 'ru' && city.nameRu ? city.nameRu : city.name) || '';
                return name.toLowerCase().includes(citySearch.trim().toLowerCase());
              })
              .map(city => (
                <button
                  key={city.id}
                  onClick={() => { handleFilterChange({ ...filters, cityId: city.id.toString() }); setIsCityModalOpen(false); }}
                  className={`w-full text-left px-4 py-3 rounded-xl transition-colors ${filters.cityId?.toString() === city.id.toString() ? 'bg-primary/5 text-primary font-bold' : 'hover:bg-gray-50 text-gray-700'}`}
                >
                  {language === 'ru' && city.nameRu ? city.nameRu : city.name}
                </button>
              ))}
          </div>
        </div>
      </Modal>

      {/* Condition Filter Modal */}
      <Modal
        isOpen={isConditionModalOpen}
        onClose={() => setIsConditionModalOpen(false)}
        title={t('listings.condition')}
      >
        <div className="p-4 sm:p-0 space-y-1">
          <button
            onClick={() => { handleFilterChange({ ...filters, condition: undefined }); setIsConditionModalOpen(false); }}
            className={`w-full text-left px-4 py-3.5 rounded-xl transition-colors ${!filters.condition ? 'bg-primary/5 text-primary font-bold' : 'hover:bg-gray-50 text-gray-700'}`}
          >
            {t('listings.allConditions')}
          </button>
          <button
            onClick={() => { handleFilterChange({ ...filters, condition: 'new' }); setIsConditionModalOpen(false); }}
            className={`w-full text-left px-4 py-3.5 rounded-xl transition-colors ${filters.condition === 'new' ? 'bg-primary/5 text-primary font-bold' : 'hover:bg-gray-50 text-gray-700'}`}
          >
            {t('listings.conditionNew')}
          </button>
          <button
            onClick={() => { handleFilterChange({ ...filters, condition: 'used' }); setIsConditionModalOpen(false); }}
            className={`w-full text-left px-4 py-3.5 rounded-xl transition-colors ${filters.condition === 'used' ? 'bg-primary/5 text-primary font-bold' : 'hover:bg-gray-50 text-gray-700'}`}
          >
            {t('listings.conditionUsed')}
          </button>
        </div>
      </Modal>

      {/* Delivery Filter Modal */}
      <Modal
        isOpen={isDeliveryModalOpen}
        onClose={() => setIsDeliveryModalOpen(false)}
        title={t('listings.delivery')}
      >
        <div className="p-4 sm:p-0 space-y-1">
          <button
            onClick={() => { handleFilterChange({ ...filters, isDeliverable: undefined }); setIsDeliveryModalOpen(false); }}
            className={`w-full text-left px-4 py-3.5 rounded-xl transition-colors ${filters.isDeliverable === undefined ? 'bg-primary/5 text-primary font-bold' : 'hover:bg-gray-50 text-gray-700'}`}
          >
            {t('listings.deliveryNotImportant')}
          </button>
          <button
            onClick={() => { handleFilterChange({ ...filters, isDeliverable: true }); setIsDeliveryModalOpen(false); }}
            className={`w-full text-left px-4 py-3.5 rounded-xl transition-colors ${filters.isDeliverable === true ? 'bg-primary/5 text-primary font-bold' : 'hover:bg-gray-50 text-gray-700'}`}
          >
            {t('common.yes')}
          </button>
          <button
            onClick={() => { handleFilterChange({ ...filters, isDeliverable: false }); setIsDeliveryModalOpen(false); }}
            className={`w-full text-left px-4 py-3.5 rounded-xl transition-colors ${filters.isDeliverable === false ? 'bg-primary/5 text-primary font-bold' : 'hover:bg-gray-50 text-gray-700'}`}
          >
            {t('common.no')}
          </button>
        </div>
      </Modal>

      {/* Seller Type Filter Modal */}
      <Modal
        isOpen={isSellerTypeModalOpen}
        onClose={() => setIsSellerTypeModalOpen(false)}
        title={t('listings.sellerType')}
      >
        <div className="p-4 sm:p-0 space-y-1">
          <button
            onClick={() => { handleFilterChange({ ...filters, isStore: undefined }); setIsSellerTypeModalOpen(false); }}
            className={`w-full text-left px-4 py-3.5 rounded-xl transition-colors ${filters.isStore === undefined ? 'bg-primary/5 text-primary font-bold' : 'hover:bg-gray-50 text-gray-700'}`}
          >
            {t('listings.sellerAll')}
          </button>
          <button
            onClick={() => { handleFilterChange({ ...filters, isStore: true }); setIsSellerTypeModalOpen(false); }}
            className={`w-full text-left px-4 py-3.5 rounded-xl transition-colors ${filters.isStore === true ? 'bg-primary/5 text-primary font-bold' : 'hover:bg-gray-50 text-gray-700'}`}
          >
            {t('listings.sellerStore')}
          </button>
          <button
            onClick={() => { handleFilterChange({ ...filters, isStore: false }); setIsSellerTypeModalOpen(false); }}
            className={`w-full text-left px-4 py-3.5 rounded-xl transition-colors ${filters.isStore === false ? 'bg-primary/5 text-primary font-bold' : 'hover:bg-gray-50 text-gray-700'}`}
          >
            {t('listings.sellerPersonal')}
          </button>
        </div>
      </Modal>

      {/* Sort Filter Modal */}
      <Modal
        isOpen={isSortModalOpen}
        onClose={() => setIsSortModalOpen(false)}
        title={t('listings.sort')}
      >
        <div className="p-4 sm:p-0 space-y-1">
          <button
            onClick={() => { handleFilterChange({ ...filters, sortBy: 'latest' }); setIsSortModalOpen(false); }}
            className={`w-full text-left px-4 py-4 rounded-xl transition-colors ${filters.sortBy === 'latest' || !filters.sortBy ? 'bg-primary/5 text-primary font-bold' : 'hover:bg-gray-50 text-gray-700'}`}
          >
            {t('listings.sortByDate')}
          </button>
          <button
            onClick={() => { handleFilterChange({ ...filters, sortBy: 'cheap' }); setIsSortModalOpen(false); }}
            className={`w-full text-left px-4 py-4 rounded-xl transition-colors ${filters.sortBy === 'cheap' ? 'bg-primary/5 text-primary font-bold' : 'hover:bg-gray-50 text-gray-700'}`}
          >
            {t('listings.sortByCheap')}
          </button>
          <button
            onClick={() => { handleFilterChange({ ...filters, sortBy: 'expensive' }); setIsSortModalOpen(false); }}
            className={`w-full text-left px-4 py-4 rounded-xl transition-colors ${filters.sortBy === 'expensive' ? 'bg-primary/5 text-primary font-bold' : 'hover:bg-gray-50 text-gray-700'}`}
          >
            {t('listings.sortByExpensive')}
          </button>
        </div>
      </Modal>

      {/* Fullscreen Mobile Filter Drawer */}
      {isMobileFilterOpen && typeof document !== 'undefined' && createPortal(
        <div className="lg:hidden fixed inset-0 z-[150] bg-[#f6f7fa] flex flex-col animate-in slide-in-from-bottom duration-200">
          {/* Sticky Top Header */}
          <div className="bg-white border-b border-gray-100 px-4 h-14 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => setIsMobileFilterOpen(false)}
              className="w-9 h-9 -ml-1.5 flex items-center justify-center rounded-full text-gray-600 hover:bg-gray-100"
              aria-label={t('common.close') || 'Bağla'}
            >
              <span className="material-symbols-outlined !text-[22px]">close</span>
            </button>
            <h2 className="text-[16px] font-bold text-[#212121]">{t('listings.filters')}</h2>
            <button
              type="button"
              onClick={() =>
                setDraftFilters({
                  query: draftFilters.query,
                  categoryId: draftFilters.categoryId,
                  subCategoryId: '',
                  userId: draftFilters.userId,
                  seoPageId: draftFilters.seoPageId,
                  sortBy: 'latest',
                  dynamicProperties: {},
                })
              }
              className="text-[14px] font-medium text-[#607afb] hover:opacity-80 px-1 py-1"
            >
              {t('common.reset')}
            </button>
          </div>

          {/* Scrollable Cards Body */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <FilterPanel
                mode="mobile"
                filters={draftFilters}
                onFilterChange={setDraftFilters}
                categories={categories}
                subCategories={activeSubCategories}
                selectedSubCategoryName={draftSelectedSubCategoryLabel}
                onOpenSubCategoryPicker={() => openSubCategoryPicker('drawer')}
                onSubCategorySelect={(sc) =>
                  setDraftFilters(prev => ({
                    ...prev,
                    subCategoryId: sc ? sc.id : '',
                    dynamicProperties: {},
                  }))
                }
              />
            </div>

            {/* Sort Card */}
            <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="text-[15px] text-[#212121] mb-3">{t('listings.sort')}</div>
              <div className="flex flex-wrap gap-2">
                {[
                  { value: 'latest', label: t('listings.sortByDate') },
                  { value: 'cheap', label: t('listings.sortByCheap') },
                  { value: 'expensive', label: t('listings.sortByExpensive') },
                ].map(opt => {
                  const isActive = (draftFilters.sortBy || 'latest') === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraftFilters(prev => ({ ...prev, sortBy: opt.value }))}
                      className={`px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors ${isActive ? 'bg-[#607afb] text-white' : 'bg-[#f1f2f4] text-[#212121]'
                        }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sticky Bottom Footer */}
          <div className="bg-white border-t border-gray-100 p-4 shrink-0">
            <Button
              className="w-full h-12 rounded-xl font-bold text-[15px] bg-[#607afb] hover:bg-[#4e67e6] text-white"
              onClick={applyMobileDrawerFilters}
            >
              {t('listings.showResults')}
            </Button>
          </div>
        </div>,
        document.body
      )}

      {/* Fullscreen Mobile Subcategory Picker */}
      {isSubCategoryModalOpen && typeof document !== 'undefined' && createPortal(
        <div className="lg:hidden fixed inset-0 z-[160] bg-white flex flex-col animate-in slide-in-from-right duration-200">
          {/* Header */}
          <div className="bg-white border-b border-gray-100 px-4 h-14 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => setIsSubCategoryModalOpen(false)}
              className="w-9 h-9 -ml-1.5 flex items-center justify-center rounded-full text-[#212121] hover:bg-gray-100"
              aria-label={t('listings.back')}
            >
              <span className="material-symbols-outlined !text-[24px]">chevron_left</span>
            </button>
            <h2 className="text-[16px] font-bold text-[#212121] truncate px-2">
              {subCategoryFilterTitle}
            </h2>
            {((subCategoryPickerMode === 'pill' && filters.subCategoryId) ||
              (subCategoryPickerMode === 'drawer' && draftFilters.subCategoryId)) ? (
              <button
                type="button"
                onClick={() => {
                  if (subCategoryPickerMode === 'pill') {
                    handleSubCategorySelect(null);
                  } else {
                    setDraftFilters(prev => ({ ...prev, subCategoryId: '', dynamicProperties: {} }));
                  }
                  setIsSubCategoryModalOpen(false);
                }}
                className="text-[14px] font-medium text-[#607afb] px-1 py-1 shrink-0"
              >
                {t('common.reset')}
              </button>
            ) : (
              <div className="w-9" />
            )}
          </div>

          {/* Search Input */}
          {activeSubCategories.length > 6 && (
            <div className="px-4 py-3 border-b border-gray-100 shrink-0">
              <div className="relative">
                <span className="material-symbols-outlined !text-[20px] text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2">search</span>
                <input
                  type="text"
                  placeholder={t('listings.searchPlaceholder') || 'Axtarış'}
                  value={subCategorySearch}
                  onChange={(e) => setSubCategorySearch(e.target.value)}
                  className="w-full h-11 pl-10 pr-9 bg-[#f1f2f4] rounded-full outline-none placeholder:text-gray-400 text-[14px] focus:ring-1 focus:ring-gray-300"
                />
                {subCategorySearch && (
                  <button
                    type="button"
                    onClick={() => setSubCategorySearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <span className="material-symbols-outlined !text-[18px]">close</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Options List */}
          <div className="flex-1 overflow-y-auto divide-y divide-gray-100 px-4">
            {activeSubCategories
              .filter((sc: any) =>
                !subCategorySearch.trim() ||
                (sc.name || '').toLowerCase().includes(subCategorySearch.trim().toLowerCase())
              )
              .map((sc: any) => {
                const currentSelectedId =
                  subCategoryPickerMode === 'pill' ? filters.subCategoryId : draftFilters.subCategoryId;
                const isSelected = currentSelectedId === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      if (subCategoryPickerMode === 'pill') {
                        handleSubCategorySelect(isSelected ? null : sc);
                      } else {
                        setDraftFilters(prev => ({
                          ...prev,
                          subCategoryId: isSelected ? '' : sc.id,
                          dynamicProperties: {},
                        }));
                      }
                      setIsSubCategoryModalOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-3 py-3.5 text-left active:bg-gray-50 transition-colors"
                  >
                    <span
                      className={`text-[15px] leading-snug ${isSelected ? 'text-[#607afb] font-semibold' : 'text-[#212121]'
                        }`}
                    >
                      {sc.name}
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${isSelected
                        ? 'border-[#607afb] bg-[#607afb]'
                        : 'border-gray-300'
                        }`}
                    >
                      {isSelected && <span className="w-2 h-2 rounded-full bg-white" />}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
