'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, useEffect, useCallback } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Pagination, Thumbs, FreeMode } from 'swiper/modules';
import type { Swiper as SwiperType } from 'swiper';
import { formatPrice, getImageUrl, generateSlug, formatNumberSafe, formatAzPhoneDisplay, formatAzPhoneMasked, formatAzPhoneForTel, formatAzPhoneForWhatsApp } from '@/lib/utils';
import { adService } from '@/services/ad.service';
import { AdDetail } from '@/types/api';
import { Product } from '@/types';
import { ROUTES } from '@/constants';
import ProductGrid from '@/components/features/products/ProductGrid';
import BannerAd from '@/components/features/ads/BannerAd';
import { AdPosition } from '@/services/banner.service';
import PromoteAdModal from '@/components/features/cabinet/PromoteAdModal';
import SpecialPromoteAdModal from '@/components/features/cabinet/SpecialPromoteAdModal';
import ReportModal from '@/components/features/ReportModal';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/contexts/LanguageContext';
import { useFormatRelativeTime } from '@/hooks/useFormatRelativeTime';
import { chatService } from '@/services/chat.service';
import { toast } from 'sonner';

import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import 'swiper/css/thumbs';
import 'swiper/css/free-mode';
import { useScrollDirection } from '@/hooks/useScrollDirection';
import { VipIcon, PremiumIcon } from '@/components/ui/AdIcons';

export default function ProductDetailContent({ id, initialProduct }: { id: string; initialProduct?: AdDetail }) {
  const { user, isAuthenticated } = useAuth();
  const router = useRouter();
  const { t, language } = useLanguage();
  const formatRelativeTime = useFormatRelativeTime();

  const [product, setProduct] = useState<AdDetail | null>(initialProduct || null);
  const [loading, setLoading] = useState(!initialProduct);
  const [error, setError] = useState<string | null>(null);
  const [thumbsSwiper, setThumbsSwiper] = useState<SwiperType | null>(null);
  const [showFullPhone, setShowFullPhone] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [hasRefetchedClient, setHasRefetchedClient] = useState(false);
  const [similarVipProducts, setSimilarVipProducts] = useState<Product[]>([]);
  const [similarNormalProducts, setSimilarNormalProducts] = useState<Product[]>([]);
  const [storeAds, setStoreAds] = useState<Product[]>([]);
  const [isFollowingStore, setIsFollowingStore] = useState(false);
  const [isWorkHoursExpanded, setIsWorkHoursExpanded] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const handleStartChat = async () => {
    if (!product) return;
    try {
      if (!isAuthenticated || !user) {
        toast.error(t('product.loginRequired'));
        return;
      }

      if (user.id === product.userId) {
        toast.error(t('product.ownAdMessageError'));
        return;
      }

      const chat = await chatService.startChat(product.userId, product.id);
      router.push(`/cabinet/messages?chatId=${chat.chatId}`);
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Mesaj göndərmək mümkün olmadı');
    }
  };
  const [isPromoteModalOpen, setIsPromoteModalOpen] = useState(false);
  const [isSpecialPromoteModalOpen, setIsSpecialPromoteModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isChangingFav, setIsChangingFav] = useState(false);
  const [lightboxSwiper, setLightboxSwiper] = useState<SwiperType | null>(null);


  const formatBooleanValue = (name: string, value: string | boolean) => {
    const strVal = String(value).toLowerCase();
    if (strVal !== 'true' && strVal !== 'false') return value;

    const isTrue = strVal === 'true';
    const lowerName = name.toLowerCase();

    if (lowerName.includes('kredit') || lowerName.includes('barter') || lowerName.includes('çatdırılma') || lowerName.includes('zəmanət')) {
      return isTrue ? t('product.available') : t('product.notAvailable');
    }
    return isTrue ? t('common.yes') : t('common.no');
  };

  useEffect(() => {
    setHasRefetchedClient(false);
  }, [id]);

  useEffect(() => {
    if (!isAuthenticated) {
      if (typeof window !== 'undefined') {
        const offlineFavs = localStorage.getItem('offline_favourites');
        if (offlineFavs) {
          try {
            const ids = JSON.parse(offlineFavs);
            if (Array.isArray(ids) && ids.includes(id)) {
              setIsFavorite(true);
            } else {
              setIsFavorite(false);
            }
          } catch (e) {
            console.error(e);
          }
        }
      }
    }
  }, [id, isAuthenticated]);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        let data = product;
        const shouldFetchOnClient = !data || (isAuthenticated && !hasRefetchedClient);

        if (shouldFetchOnClient) {
          if (!data) setLoading(true);
          data = await adService.getAdById(id);
          setProduct(data);
          setIsFavorite(data.isFavourite);
          setIsFollowingStore(data.isFollowingStore || false);
          if (isAuthenticated) {
            setHasRefetchedClient(true);
          }
        } else if (data) {
          setIsFavorite(data.isFavourite);
          setIsFollowingStore(data.isFollowingStore || false);
        }

        if (!data) return;

        // Increment view count when viewed
        adService.incrementViewCount(id).catch(err => console.error('Error incrementing view count:', err));

        // Fetch Store ads if it's a store
        if (data.isStore && data.storeId) {
          try {
            const { storeService } = await import('@/services/store.service');
            const ads = await storeService.getStoreAds(data.storeId);
            const transformed = (ads || []).filter((ad: any) => ad.id !== data.id && ad.pinCode?.toString() !== data.pinCode?.toString()).slice(0, 8).map((ad: any) => {
              const imageUrl = ad.image ? getImageUrl(ad.image) : null;
              return {
                id: ad.id.toString(),
                title: ad.title,
                pinCode: ad.pinCode,
                parentCategorySlug: ad.parentCategorySlug,
                childCategorySlug: ad.childCategorySlug,
                price: ad.price,
                currency: '₼',
                images: imageUrl ? [imageUrl] : [],
                category: { name: language === 'ru' && ad.categoryRu ? ad.categoryRu : (ad.categoryName || ad.category || ''), slug: ad.parentCategorySlug || '' },
                location: { city: ad.city || '', cityRu: ad.cityRu },
                createdAt: new Date(ad.createdDate),
                isStore: true,
                store: {
                  name: data.storeName || '',
                  logo: data.storeLogoUrl ? getImageUrl(data.storeLogoUrl) : undefined
                }
              } as any;
            });
            setStoreAds(transformed);
          } catch (err) {
            console.error('Error fetching store ads:', err);
          }
        }

        if (data.categoryId) {
          // Fetch VIP ads for the category
          adService.getVipAds({ categoryId: data.categoryId, pageNumber: 1, pageSize: 12 })
            .then(ads => {
              const transformed = (ads || []).filter(ad => ad.id !== data.id && ad.pinCode?.toString() !== data.pinCode?.toString()).slice(0, 4).map((ad: any) => {
                const imageUrl = ad.image ? getImageUrl(ad.image) : null;
                return {
                  id: ad.id.toString(),
                  title: ad.title,
                  pinCode: ad.pinCode,
                  parentCategorySlug: ad.parentCategorySlug,
                  childCategorySlug: ad.childCategorySlug,
                  price: ad.price,
                  currency: '₼',
                  images: imageUrl ? [imageUrl] : [],
                  category: { name: language === 'ru' && ad.categoryRu ? ad.categoryRu : ad.category, slug: ad.parentCategorySlug },
                  subCategory: ad.childCategorySlug ? { name: language === 'ru' && ad.subCategoryRu ? ad.subCategoryRu : (ad.subCategory || ''), slug: ad.childCategorySlug } : undefined,
                  location: { city: ad.city ?? '', cityRu: ad.cityRu },
                  createdAt: new Date(ad.createdDate),
                  isPremium: ad.isPremium,
                  isFeatured: true,
                  isBoosted: ad.isBoosted,
                  isFavourite: ad.isFavourite,
                } as any;
              });
              setSimilarVipProducts(transformed);
            })
            .catch(err => console.error('Error fetching similar VIP ads:', err));

          // Fetch Normal ads for the category
          adService.getAllAds({ categoryId: data.categoryId, pageNumber: 1, pageSize: 10 })
            .then(res => {
              const ads = res.data || [];
              const filtered = ads.filter(ad => ad.id !== data.id && ad.pinCode?.toString() !== data.pinCode?.toString() && !ad.isVip).slice(0, 8);
              const transformed = filtered.map((ad: any) => {
                const imageUrl = ad.image ? getImageUrl(ad.image) : null;
                return {
                  id: ad.id.toString(),
                  title: ad.title,
                  pinCode: ad.pinCode,
                  parentCategorySlug: ad.parentCategorySlug,
                  childCategorySlug: ad.childCategorySlug,
                  price: ad.price,
                  currency: '₼',
                  images: imageUrl ? [imageUrl] : [],
                  category: { name: language === 'ru' && ad.categoryRu ? ad.categoryRu : ad.category, slug: ad.parentCategorySlug },
                  subCategory: ad.childCategorySlug ? { name: language === 'ru' && ad.subCategoryRu ? ad.subCategoryRu : (ad.subCategory || ''), slug: ad.childCategorySlug } : undefined,
                  location: { city: ad.city ?? '', cityRu: ad.cityRu },
                  createdAt: new Date(ad.createdDate),
                  isPremium: ad.isPremium,
                  isFeatured: ad.isVip,
                  isBoosted: ad.isBoosted,
                  isFavourite: ad.isFavourite,
                } as any;
              });
              setSimilarNormalProducts(transformed);
            })
            .catch(err => console.error('Error fetching similar normal ads:', err));
        }
      } catch (err: any) {
        console.error('Error fetching product:', err);
        setError(t('product.loadError'));
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchProduct();
  }, [id, language, product, isAuthenticated, hasRefetchedClient]);

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="flex flex-col justify-center items-center min-h-screen gap-4">
        <p className="text-xl font-bold text-gray-800">{error || t('product.notFound')}</p>
        <Link href="/" className="text-primary hover:underline">{t('product.goHome')}</Link>
      </div>
    );
  }

  const images = product.images && product.images.length > 0
    ? product.images.map(img => getImageUrl(img))
    : ['/placeholder-product.jpg'];

  const handleFavoriteToggle = useCallback(async () => {
    if (isChangingFav || !product) return;
    try {
      setIsChangingFav(true);
      if (isFavorite) {
        await adService.removeFromFavourites(product.id || '');
      } else {
        await adService.addToFavourites(product.id || '');
      }
      setIsFavorite(!isFavorite);
    } catch (err) {
      console.error('Favorite toggle error:', err);
    } finally {
      setIsChangingFav(false);
    }
  }, [isFavorite, isChangingFav, product]);

  // Sync favorite status with Header.tsx (mobile)
  useEffect(() => {
    // Notify Header of the current status
    window.dispatchEvent(new CustomEvent('ad-favorite-status', { detail: { isFavorite } }));

    const handleRequest = () => {
      window.dispatchEvent(new CustomEvent('ad-favorite-status', { detail: { isFavorite } }));
    };

    const handleToggle = () => {
      handleFavoriteToggle();
    };

    window.addEventListener('request-ad-favorite-status', handleRequest);
    window.addEventListener('toggle-favorite-ad', handleToggle);

    return () => {
      window.removeEventListener('request-ad-favorite-status', handleRequest);
      window.removeEventListener('toggle-favorite-ad', handleToggle);
    };
  }, [isFavorite, handleFavoriteToggle]);

  const handleFollowStore = async () => {
    if (isChangingFav || !product?.storeId) return;
    try {
      setIsChangingFav(true);
      const { storeService } = await import('@/services/store.service');
      await storeService.toggleFollowStore(product.storeId);
      setIsFollowingStore(!isFollowingStore);
    } catch (err) {
      console.error('Follow store error:', err);
    } finally {
      setIsChangingFav(false);
    }
  };

  const getSchForDay = (d: number) => {
    if (!product || !product.storeWorkSchedules) return null;
    return product.storeWorkSchedules.find(ws => {
      if (typeof ws.dayOfWeek === 'number') return ws.dayOfWeek === d;
      const dayMap: Record<string, number> = {
        'Sunday': 0, 'Monday': 1, 'Tuesday': 2, 'Wednesday': 3, 'Thursday': 4, 'Friday': 5, 'Saturday': 6
      };
      if (dayMap[ws.dayOfWeek] !== undefined) return dayMap[ws.dayOfWeek] === d;
      const sInt = parseInt(ws.dayOfWeek);
      return !isNaN(sInt) && sInt === d;
    });
  };

  const getDayName = (day: number) => {
    return t(`common.days.${day}`);
  };

  const getStoreStatus = () => {
    if (!product || !product.storeWorkSchedules || product.storeWorkSchedules.length === 0) return null;

    const now = new Date();
    const day = now.getDay();
    const currentSchedule = getSchForDay(day);

    if (!currentSchedule) {
      for (let i = 1; i <= 7; i++) {
        const nextDay = (day + i) % 7;
        const nextSch = getSchForDay(nextDay);
        if (nextSch && (nextSch.isOpen24Hours || nextSch.openTime)) {
          const openStr = nextSch.isOpen24Hours ? t('common.storeStatus.open24h') : t('common.storeStatus.opensAt', { time: nextSch.openTime?.slice(0, 5) || '' });
          return { isOpen: false, text: `${t('common.storeStatus.closed')} (${nextDay === (day + 1) % 7 ? t('common.storeStatus.tomorrow') : getDayName(nextDay)} ${openStr})` };
        }
      }
      return { isOpen: false, text: t('common.storeStatus.closed') };
    }

    if (currentSchedule.isOpen24Hours) return { isOpen: true, text: t('common.storeStatus.open24h') };

    if (!currentSchedule.openTime || !currentSchedule.closeTime) {
      return { isOpen: false, text: t('common.storeStatus.closed') };
    }

    const [nowH, nowM] = [now.getHours(), now.getMinutes()];
    const nowTotal = nowH * 60 + nowM;

    const [startH, startM] = currentSchedule.openTime.split(':').map(Number);
    const [endH, endM] = currentSchedule.closeTime.split(':').map(Number);
    const startTotal = startH * 60 + startM;
    const endTotal = endH * 60 + endM;

    if (nowTotal >= startTotal && nowTotal < endTotal) {
      return { isOpen: true, text: `${t('common.storeStatus.open')} (${t('common.storeStatus.closesAt', { time: currentSchedule.closeTime.slice(0, 5) })})` };
    } else if (nowTotal < startTotal) {
      return { isOpen: false, text: `${t('common.storeStatus.closed')} (${t('common.storeStatus.opensAt', { time: currentSchedule.openTime.slice(0, 5) })})` };
    } else {
      for (let i = 1; i <= 7; i++) {
        const nextDay = (day + i) % 7;
        const nextSch = getSchForDay(nextDay);
        if (nextSch && (nextSch.isOpen24Hours || nextSch.openTime)) {
          const openStr = nextSch.isOpen24Hours ? t('common.storeStatus.open24h') : t('common.storeStatus.opensAt', { time: nextSch.openTime?.slice(0, 5) || '' });
          return { isOpen: false, text: `${t('common.storeStatus.closed')} (${nextDay === (day + 1) % 7 ? t('common.storeStatus.tomorrow') : getDayName(nextDay)} ${openStr})` };
        }
      }
      return { isOpen: false, text: t('common.storeStatus.closed') };
    }
  };

  const storeStatus = getStoreStatus();

  const isDatingAd = product?.category?.toLowerCase() === 'tanışlıq' ||
    product?.parentCategoryName?.toLowerCase() === 'tanışlıq' ||
    product?.subCategory?.toLowerCase() === 'tanışlıq' ||
    product?.categoryRu?.toLowerCase() === 'знакомства' ||
    product?.parentCategoryNameRu?.toLowerCase() === 'знакомства' ||
    product?.subCategoryRu?.toLowerCase() === 'знакомства';

  return (
    <main className="w-full bg-gray-50 min-h-screen">
      <div className="w-full flex">
        {/* Left Banner */}
        <aside className="hidden xl:block flex-1 min-w-[160px] 2xl:min-w-[200px]">
          <div className="sticky top-[64px] h-[calc(100vh-64px)] w-full">
            <BannerAd
              position={AdPosition.LeftSidebar}
              categoryId={product.categoryId}
              cityId={product.cityId}
              className="w-full h-full !rounded-none"
              noBoard
            />
          </div>
        </aside>

        {/* Main Content Wrappers */}
        <div className="w-full max-w-[1024px] mx-auto px-4 lg:px-6">
          <div className="flex flex-col gap-6 w-full pt-5 pb-24 sm:py-10">
            {/* Breadcrumb */}
            <div>
              <div className="flex flex-wrap gap-1.5 items-center">
                <Link className="text-gray-500 text-sm font-medium leading-normal hover:text-primary transition-colors" href="/">{t('product.homePage')}</Link>
                <span className="text-gray-400 text-sm font-medium leading-normal">/</span>
                <Link
                  className="text-gray-500 text-sm font-medium leading-normal hover:text-primary transition-colors"
                  href={`/elanlar/${product.parentCategorySlug}`}
                >
                  {language === 'ru' && product.parentCategoryNameRu ? product.parentCategoryNameRu : product.parentCategoryName}
                </Link>
                {product.childCategorySlug && product.childCategorySlug !== product.parentCategorySlug && (
                  <>
                    <span className="text-gray-400 text-sm font-medium leading-normal">/</span>
                    <Link
                      className="text-gray-500 text-sm font-medium leading-normal hover:text-primary transition-colors"
                      href={`/elanlar/${product.parentCategorySlug}/${product.childCategorySlug}`}
                    >
                      {language === 'ru' && product.categoryRu ? product.categoryRu : product.category}
                    </Link>
                  </>
                )}
                {product.subCategory && (
                  <>
                    <span className="text-gray-400 text-sm font-medium leading-normal">/</span>
                    <Link
                      className="text-gray-500 text-sm font-medium leading-normal hover:text-primary transition-colors"
                      href={`${ROUTES.LISTINGS}?categoryId=${product.categoryId}${product.subCategoryId ? `&subCategoryId=${product.subCategoryId}` : ''}`}
                    >
                      {language === 'ru' && product.subCategoryRu ? product.subCategoryRu : product.subCategory}
                    </Link>
                  </>
                )}
                {product.dynamicFields?.find(f => f.name === 'Marka') && (
                  <>
                    <span className="text-gray-400 text-sm font-medium leading-normal">/</span>
                    <Link
                      className="text-gray-500 text-sm font-medium leading-normal hover:text-primary transition-colors"
                      href={`${ROUTES.LISTINGS}?categoryId=${product.categoryId}${product.subCategoryId ? `&subCategoryId=${product.subCategoryId}` : ''}&p[${product.dynamicFields.find(f => f.name === 'Marka')!.categoryFieldId}]=${encodeURIComponent(product.dynamicFields.find(f => f.name === 'Marka')!.value as string)}`}
                    >
                      {product.dynamicFields.find(f => f.name === 'Marka')!.value}
                    </Link>
                  </>
                )}
              </div>
            </div>

            {/* Title Area */}
            <div className="hidden lg:flex flex-wrap justify-between items-start gap-3">
              <div className="flex flex-col gap-3 flex-1">
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-gray-900 text-2xl font-bold leading-tight">
                    {product.title}
                  </h1>
                  <div className="flex gap-2">
                    {product.isPremium && (
                      <PremiumIcon size={28} title="Premium" className="shrink-0" />
                    )}
                    {product.isVip && (
                      <VipIcon size={24} title="VIP" className="shrink-0" />
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Left Column - Images & Details */}
              <div className="lg:col-span-2 space-y-6">
                {/* Image Gallery */}
                <div className="space-y-3">
                  <div className="relative w-[calc(100%+2rem)] -mx-4 sm:w-full sm:mx-0 aspect-[4/3] max-h-[500px] bg-gray-100 rounded-none sm:rounded-xl overflow-hidden shadow-none sm:shadow-sm border-y border-x-0 sm:border border-gray-100 group">
                    {/* VIP/Premium Badges Overlay for Mobile */}
                    {(product.isPremium || product.isVip) && (
                      <div className="lg:hidden absolute bottom-4 left-4 z-20 flex items-center gap-1.5 bg-white/95 px-2.5 py-1.5 rounded-xl backdrop-blur-sm shadow-md border border-white/20">
                        {product.isPremium && (
                          <PremiumIcon size={22} title="Premium" className="shrink-0" />
                        )}
                        {product.isVip && (
                          <VipIcon size={20} title="VIP" className="shrink-0" />
                        )}
                      </div>
                    )}

                    <div className="absolute inset-0 z-0">
                      <Image
                        src={images[activeImageIndex]}
                        alt={product.title}
                        title={product.title}
                        fill
                        className="object-cover blur-2xl scale-110 opacity-30"
                      />
                    </div>

                    <Swiper
                      modules={[Navigation, Pagination, Thumbs]}
                      navigation={{
                        prevEl: '.swiper-button-prev-custom',
                        nextEl: '.swiper-button-next-custom',
                      }}
                      thumbs={{ swiper: thumbsSwiper && !thumbsSwiper.destroyed ? thumbsSwiper : null }}
                      onSlideChange={(swiper) => setActiveImageIndex(swiper.realIndex)}
                      className="h-full w-full z-10"
                      loop={images.length > 1}
                      spaceBetween={0}
                      initialSlide={0}
                    >
                      {images.map((img, idx) => (
                        <SwiperSlide key={idx}>
                          <div
                            className="relative w-full h-full cursor-zoom-in"
                            onClick={() => setIsLightboxOpen(true)}
                          >
                            <Image
                              src={img}
                              alt={product.title}
                              title={product.title}
                              fill
                              className="object-contain"
                              priority={idx === 0}
                            />
                          </div>
                        </SwiperSlide>
                      ))}
                    </Swiper>

                    <div className="absolute bottom-4 right-4 z-20 bg-black/50 text-white text-xs font-bold px-2 py-1 rounded-md backdrop-blur-sm pointer-events-none">
                      {activeImageIndex + 1} / {images.length}
                    </div>

                    <button
                      onClick={() => setIsLightboxOpen(true)}
                      className="absolute top-4 right-4 z-20 bg-white/80 hover:bg-white text-gray-800 p-2 rounded-lg shadow-md transition-all opacity-0 group-hover:opacity-100"
                    >
                      <span className="material-symbols-outlined !text-[20px]">fullscreen</span>
                    </button>

                    {images.length > 1 && (
                      <>
                        <button className="swiper-button-prev-custom absolute top-1/2 left-4 -translate-y-1/2 z-20 bg-white/90 text-gray-800 rounded-full size-9 flex items-center justify-center hover:bg-white transition-all shadow-md opacity-0 group-hover:opacity-100">
                          <span className="material-symbols-outlined !text-[20px]">chevron_left</span>
                        </button>
                        <button className="swiper-button-next-custom absolute top-1/2 right-4 -translate-y-1/2 z-20 bg-white/90 text-gray-800 rounded-full size-9 flex items-center justify-center hover:bg-white transition-all shadow-md opacity-0 group-hover:opacity-100">
                          <span className="material-symbols-outlined !text-[20px]">chevron_right</span>
                        </button>
                      </>
                    )}
                  </div>

                  {images.length > 1 && (
                    <Swiper
                      onSwiper={setThumbsSwiper}
                      modules={[FreeMode, Thumbs]}
                      spaceBetween={8}
                      slidesPerView={7}
                      freeMode={true}
                      watchSlidesProgress={true}
                      className="thumbs-swiper"
                    >
                      {images.map((img, idx) => (
                        <SwiperSlide key={idx} className="!w-20">
                          <div className={`relative aspect-square rounded-lg overflow-hidden cursor-pointer border-2 transition-all shadow-sm ${activeImageIndex === idx ? 'border-primary' : 'border-transparent hover:border-gray-300'}`}>
                            <Image
                              src={img}
                              alt={product.title}
                              title={product.title}
                              fill
                              className="object-cover"
                            />
                          </div>
                        </SwiperSlide>
                      ))}
                    </Swiper>
                  )}
                </div>

                {/* Mobile Title & Price Card */}
                <div className="lg:hidden bg-white rounded-xl shadow-sm p-4 border border-gray-100 flex flex-col gap-2">
                  <div className="flex justify-between items-start gap-4">
                    {!isDatingAd && (
                      <div className="flex items-baseline text-gray-800">
                        <span className="text-2xl font-bold">{formatNumberSafe(product.price)}</span>
                        <span className="text-lg font-bold ml-1">₼</span>
                      </div>
                    )}
                    <button
                      onClick={() => setIsReportModalOpen(true)}
                      className="flex cursor-pointer items-center justify-center rounded-xl size-10 bg-gray-50 text-gray-400 border border-gray-100 hover:text-red-500 hover:border-red-100 transition-colors shrink-0"
                      title={t('product.report')}
                    >
                      <span className="material-symbols-outlined !text-xl">flag</span>
                    </button>
                  </div>
                  <h1 className="text-gray-600 text-[15px] font-medium leading-relaxed">
                    {product.title}
                  </h1>
                </div>

                {/* Specs */}
                <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100">
                  <div className="p-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-0">
                      <div className="flex justify-between items-center py-2.5 border-b border-gray-100">
                        <span className="text-[#8D94AD] text-[15px]">{t('product.city')}</span>
                        <span className="text-[#212121] text-[15px] font-medium">{(language === 'ru' && product.cityRu ? product.cityRu : product.city) || t('product.notShown')}</span>
                      </div>
                      {(() => {
                        const NON_PRODUCT_CATEGORIES = [
                          'İş elanları', 'Vakansiyalar', 'İş axtarıram', 'Xidmətlər və biznes', 'Daşınmaz əmlak', 'Tanışlıq',
                          'Вакансии', 'Ищу работу', 'Услуги и бизнес', 'Недвижимость', 'Знакомства'
                        ];
                        const isNonProduct = NON_PRODUCT_CATEGORIES.some(cat =>
                          product.category?.toLowerCase().trim().includes(cat.toLowerCase()) ||
                          product.parentCategoryName?.toLowerCase().trim().includes(cat.toLowerCase()) ||
                          product.categoryRu?.toLowerCase().trim().includes(cat.toLowerCase()) ||
                          product.parentCategoryNameRu?.toLowerCase().trim().includes(cat.toLowerCase())
                        );
                        if (isNonProduct) return null;
                        return (
                          <>
                            <div className="flex justify-between items-center py-2.5 border-b border-gray-100">
                              <span className="text-[#8D94AD] text-[15px]">{t('product.condition')}</span>
                              <span className="text-[#3D78C8] text-[15px] cursor-pointer hover:underline">{product.isNew ? t('product.conditionNew') : t('product.conditionUsed')}</span>
                            </div>
                            <div className="flex justify-between items-center py-2.5 border-b border-gray-100">
                              <span className="text-[#8D94AD] text-[15px]">{t('product.delivery')}</span>
                              <span className="text-[#212121] text-[15px] font-medium">{product.isDeliverable ? t('product.available') : t('product.notAvailable')}</span>
                            </div>
                            <div className="flex justify-between items-center py-2.5 border-b border-gray-100">
                              <span className="text-[#8D94AD] text-[15px]">{t('product.productType')}</span>
                              <span className="text-[#3D78C8] text-[15px] cursor-pointer hover:underline">{(language === 'ru' && product.adTypeRu ? product.adTypeRu : product.adType) || t('product.notShown')}</span>
                            </div>
                          </>
                        );
                      })()}
                      {product.dynamicFields?.map((field, idx) => (
                        <div key={idx} className="flex justify-between items-center py-2.5 border-b border-gray-100">
                          <span className="text-[#8D94AD] text-[15px]">{language === 'ru' && field.nameRu ? field.nameRu : field.name}</span>
                          <span className="text-[#212121] text-[15px] font-medium min-w-0 max-w-[60%] text-right truncate">
                            {formatBooleanValue(language === 'ru' && field.nameRu ? field.nameRu : field.name, language === 'ru' && field.valueRu ? field.valueRu : field.value)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Description */}
                <div className="bg-white rounded-xl shadow-sm p-4 md:p-5 space-y-4 border border-gray-100">
                  <div className="border-b border-gray-100 pb-3">
                    <h3 className="text-gray-900 font-bold text-xl">{t('product.description')}</h3>
                  </div>
                  <p className="text-gray-700 text-base leading-relaxed whitespace-pre-line">
                    {product.description}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-y-4 pt-6 border-t border-gray-50">
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-gray-500">
                      <div className="flex items-center gap-1">
                        <span className="material-symbols-outlined text-sm">tag</span>
                        <span>{t('product.adNumber')}: <span className="text-gray-900 font-semibold">{product.pinCode || product.id.slice(0, 8)}</span></span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="material-symbols-outlined text-sm">visibility</span>
                        <span>{t('product.views')}: <span className="text-gray-900 font-semibold">{product.viewCount}</span></span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="material-symbols-outlined text-sm">update</span>
                        <span>{t('product.updated')}: <span className="text-gray-900 font-semibold">{formatRelativeTime(product.createdDate)}</span></span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        onClick={() => setIsPromoteModalOpen(true)}
                        className="flex items-center gap-2 px-6 py-2.5 bg-[#e8effd] hover:bg-[#d8e4f9] text-[#4a7ecb] rounded-xl transition-all font-semibold active:scale-[0.98] cursor-pointer"
                      >
                        <span className="material-symbols-outlined !text-[20px]">monitoring</span>
                        {t('product.advertise')}
                      </button>
                      <button
                        onClick={() => setIsSpecialPromoteModalOpen(true)}
                        className="flex items-center gap-2 px-6 py-2.5 bg-[#f0fdf4] hover:bg-[#dcfce7] text-[#16a34a] rounded-xl transition-all font-semibold active:scale-[0.98] cursor-pointer"
                      >
                        <span className="material-symbols-outlined !text-[20px]">campaign</span>
                        {language === 'ru' ? 'Соц./Видео Реклама' : 'Sosial/Video Reklam'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column - Action Card */}
              <div className="lg:col-span-1">
                <div className="sticky top-24">
                  <div className="bg-white rounded-3xl shadow-2xl shadow-gray-200/40 border border-gray-100 overflow-hidden flex flex-col">
                    <div className="p-6 pb-4 hidden lg:block">
                      <div className="flex items-center justify-between gap-4">
                        {!isDatingAd ? (
                          <div className="min-w-0">
                            <p className="text-[11px] font-black text-gray-400 uppercase tracking-widest mb-1">{t('product.price')}</p>
                            <h3 className="text-3xl font-black text-gray-900 tracking-tight flex items-baseline gap-1.5 whitespace-nowrap">
                              <span>{formatNumberSafe(product.price)}</span>
                              <span className="text-2xl">₼</span>
                            </h3>
                          </div>
                        ) : (
                          <div className="flex-1" /> // Spacer to keep buttons on the right
                        )}
                        <div className="flex gap-2 shrink-0">
                          <button
                            onClick={handleFavoriteToggle}
                            className={`hidden md:flex cursor-pointer items-center justify-center rounded-xl size-11 transition-all border shadow-sm ${isFavorite ? 'bg-red-50 text-red-500 border-red-100' : 'bg-gray-50 text-gray-400 border-gray-100'}`}
                            title={t('product.addToFavorites')}
                          >
                            <span className="material-symbols-outlined !text-2xl" style={{ fontVariationSettings: isFavorite ? "'FILL' 1" : "'FILL' 0" }}>favorite</span>
                          </button>
                          <button
                            onClick={() => setIsReportModalOpen(true)}
                            className="flex cursor-pointer items-center justify-center rounded-xl size-11 bg-gray-50 text-gray-400 border border-gray-100 hover:text-red-500 hover:border-red-100 transition-colors"
                            title={t('product.report')}
                          >
                            <span className="material-symbols-outlined !text-2xl">flag</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {!isDatingAd && <div className="h-px bg-gray-50 mx-6 hidden lg:block" />}

                    {/* Seller Info */}
                    <div className={`p-6 ${isDatingAd ? 'pt-6' : 'pt-5'} space-y-6`}>
                      {product.isStore ? (
                        <div className="space-y-5">
                          <Link href={ROUTES.STORE_DETAIL(product.storeSlug || '')} className="flex items-center gap-4 group">
                            <div className="relative shrink-0">
                              {product.storeLogoUrl ? (
                                <div className="size-16 rounded-2xl overflow-hidden border border-gray-100 bg-white flex items-center justify-center p-1.5">
                                  <Image src={getImageUrl(product.storeLogoUrl)} alt={product.storeName || ''} width={64} height={64} className="object-contain" />
                                </div>
                              ) : (
                                <div className="bg-primary/5 rounded-2xl size-16 flex items-center justify-center text-primary border border-primary/10">
                                  <span className="material-symbols-outlined !text-3xl font-bold">storefront</span>
                                </div>
                              )}
                              <div className={`absolute -bottom-1 -right-1 size-4 rounded-full border-2 border-white ${storeStatus?.isOpen ? 'bg-green-500' : 'bg-red-500'}`} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-gray-900 font-black text-lg leading-tight truncate group-hover:text-primary transition-colors">{product.storeName}</p>
                              <div className="flex items-center gap-1.5 mt-1">
                                <span className="text-primary font-black text-[9px] uppercase tracking-widest bg-primary/5 px-2 py-0.5 rounded-lg border border-primary/10">{t('product.store')}</span>
                                <span className="text-[#8D94AD] text-[10px] font-black uppercase tracking-wider">{product.storeAdCount || 0} {t('product.adCount')}</span>
                              </div>
                            </div>
                          </Link>
                          <Link href={ROUTES.STORE_DETAIL(product.storeSlug || '')} className="flex items-center gap-2 text-[10px] font-black text-white bg-blue-600 px-4 py-2 rounded-xl w-full shadow-lg shadow-blue-600/20 cursor-pointer">
                            <span className="material-symbols-outlined !text-[16px]">verified</span>
                            <span className="uppercase tracking-wider">{(language === 'ru' && product.storeHeadlineRu ? product.storeHeadlineRu : product.storeHeadline) || t('product.officialStore')}</span>
                          </Link>
                        </div>
                      ) : (
                        <div className="flex items-center gap-4 py-1">
                          <div className="bg-primary/5 rounded-full size-16 flex items-center justify-center text-primary border border-primary/10 shrink-0">
                            <span className="text-2xl font-black">{product.fullName?.charAt(0).toUpperCase()}</span>
                          </div>
                          <div className="min-w-0">
                            <p className="text-gray-900 font-black text-lg leading-tight truncate">{product.fullName}</p>
                            <Link
                              href={`${ROUTES.LISTINGS}?userId=${product.userId}`}
                              className="text-[13px] text-[#3D78C8] hover:underline font-bold mt-1 block"
                            >
                              {t('product.allUserListings')}
                            </Link>
                            <div className="flex items-center gap-1 mt-1 text-xs text-green-600 font-bold">
                              <span className="material-symbols-outlined !text-[14px]">verified_user</span>
                              <span>{t('product.verified')}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Contact */}
                      <div className="space-y-3">
                        <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 flex flex-col gap-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="bg-white p-2 rounded-xl text-primary shadow-sm border border-gray-100">
                                <span className="material-symbols-outlined !text-[20px]">call</span>
                              </div>
                              <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">{t('product.phone')}</span>
                            </div>
                            {!showFullPhone && (
                              <button onClick={() => setShowFullPhone(true)} className="bg-primary text-white text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg hover:bg-primary/90 shadow-md">
                                {t('product.show')}
                              </button>
                            )}
                          </div>
                          <div className="flex flex-col gap-1.5 min-h-[1.5rem] justify-center">
                            {showFullPhone ? (
                              <a
                                href={`tel:${formatAzPhoneForTel(product.phoneNumber)}`}
                                className="text-gray-900 font-black text-xl tracking-tight leading-none hover:text-primary transition-colors"
                              >
                                {formatAzPhoneDisplay(product.phoneNumber)}
                              </a>
                            ) : (
                              <span className="text-gray-900 font-black text-xl tracking-tight leading-none cursor-pointer" onClick={() => setShowFullPhone(true)}>
                                {formatAzPhoneMasked(product.phoneNumber)}
                              </span>
                            )}
                            {showFullPhone && (product.contactNumber2 || product.contactNumber3) && (
                              <div className="flex flex-col gap-1.5 mt-1 border-t border-gray-200/50 pt-2 animate-in fade-in duration-300">
                                {product.contactNumber2 && (
                                  <a href={`tel:${formatAzPhoneForTel(product.contactNumber2)}`} className="text-gray-900 font-extrabold text-lg tracking-tight leading-none hover:text-primary transition-colors">
                                    {formatAzPhoneDisplay(product.contactNumber2)}
                                  </a>
                                )}
                                {product.contactNumber3 && (
                                  <a href={`tel:${formatAzPhoneForTel(product.contactNumber3)}`} className="text-gray-900 font-extrabold text-lg tracking-tight leading-none hover:text-primary transition-colors">
                                    {formatAzPhoneDisplay(product.contactNumber3)}
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2.5">
                          <button
                            onClick={handleStartChat}
                            className="w-full flex items-center justify-center rounded-xl h-12 bg-primary text-white text-[13px] font-black uppercase gap-2.5 hover:bg-primary/90 shadow-lg shadow-primary/20 transition-all"
                          >
                            <span className="material-symbols-outlined !text-[18px]">chat</span>
                            <span>{t('product.sendMessage')}</span>
                          </button>
                          <a href={`https://wa.me/${formatAzPhoneForWhatsApp(product.phoneNumber)}`} target="_blank" rel="noopener noreferrer" className="w-full flex items-center justify-center rounded-xl h-12 bg-[#25D366] text-white text-[13px] font-black uppercase gap-2.5 hover:bg-[#20ba59] shadow-lg shadow-green-500/20">
                            <i className="fa-brands fa-whatsapp text-xl"></i>
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      </div>
                    </div>

                    {/* Global Safety Section - Outside conditional, at bottom of card */}
                    <div className="p-6 pt-0 border-t border-gray-50/50">
                      {product.isStore && (
                        <div className="py-4 space-y-4">
                          {(product.storeAddress || (product.storeWorkSchedules && product.storeWorkSchedules.length > 0)) && (
                            <div className="bg-gray-50 rounded-2xl border border-gray-100 overflow-hidden divide-y divide-gray-100">
                              {product.storeWorkSchedules && product.storeWorkSchedules.length > 0 && (
                                <div className="p-4">
                                  <div className="flex items-center justify-between cursor-pointer" onClick={() => setIsWorkHoursExpanded(!isWorkHoursExpanded)}>
                                    <div className="flex items-center gap-3">
                                      <span className={`material-symbols-outlined !text-[20px] ${storeStatus?.isOpen ? 'text-green-500' : 'text-gray-400'}`}>schedule</span>
                                      <p className={`text-[12px] font-black uppercase ${storeStatus?.isOpen ? 'text-green-600' : 'text-red-500'}`}>{storeStatus?.text}</p>
                                    </div>
                                    <span className={`material-symbols-outlined !text-[20px] text-gray-400 transition-transform ${isWorkHoursExpanded ? 'rotate-180' : ''}`}>expand_more</span>
                                  </div>

                                  {isWorkHoursExpanded && (
                                    <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col gap-2.5 animate-in slide-in-from-top-1 duration-200">
                                      {[1, 2, 3, 4, 5, 6, 0].map((dayNum) => {
                                        const sch = getSchForDay(dayNum);
                                        return (
                                          <div key={dayNum} className={`flex justify-between items-center ${new Date().getDay() === dayNum ? 'bg-primary/5 -mx-2 px-2 py-1 rounded-lg' : ''}`}>
                                            <span className={`text-[11px] font-black uppercase tracking-tight ${new Date().getDay() === dayNum ? 'text-primary' : 'text-gray-400'}`}>
                                              {getDayName(dayNum)}
                                            </span>
                                            <span className={`text-[11px] font-black ${new Date().getDay() === dayNum ? 'text-primary' : 'text-gray-900'}`}>
                                              {sch ? (sch.isOpen24Hours ? t('cabinet.settings.open24h') : (sch.openTime && sch.closeTime ? `${sch.openTime.slice(0, 5)} - ${sch.closeTime.slice(0, 5)}` : t('cabinet.settings.closed'))) : t('cabinet.settings.closed')}
                                            </span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              )}

                              {product.storeAddress && (
                                <a
                                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(product.storeAddress)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-start gap-3 p-4 hover:bg-gray-100 transition-colors group"
                                >
                                  <span className="material-symbols-outlined !text-[22px] text-primary/70 mt-0.5">location_on</span>
                                  <div className="flex flex-col gap-0.5 min-w-0">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">{t('product.storeAddress')}</span>
                                    <span className="text-[12px] font-bold text-gray-700 leading-snug truncate group-hover:text-primary transition-colors">
                                      {product.storeAddress}
                                    </span>
                                  </div>
                                </a>
                              )}
                            </div>
                          )}

                          <Link href={ROUTES.STORE_DETAIL(product.storeSlug || '')} className="w-full h-12 rounded-xl bg-primary text-white text-[12px] font-black uppercase flex items-center justify-center gap-2 shadow-md">
                            {t('product.goToStore')} <span className="material-symbols-outlined !text-[18px]">arrow_forward</span>
                          </Link>
                          <button
                            onClick={handleFollowStore}
                            className={`w-full h-11 rounded-xl text-[12px] font-black uppercase tracking-wider transition-all border flex items-center justify-center gap-2.5 ${isFollowingStore
                              ? 'bg-gray-50 text-gray-400 border-gray-200'
                              : 'bg-white text-primary border-primary/20 hover:bg-primary/5'
                              }`}
                          >
                            <span className="material-symbols-outlined !text-[20px]">
                              {isFollowingStore ? 'person_remove' : 'person_add'}
                            </span>
                            {isFollowingStore ? t('product.unfollow') : t('product.follow')}
                          </button>
                        </div>
                      )}
                      {!isDatingAd && (
                        <div className="mt-4 bg-[#FFF9E6]/50 rounded-2xl p-5 border border-[#FFE7A3]/50 space-y-2 shadow-sm">
                          <div className="flex items-center gap-2 text-[#856404]">
                            <span className="material-symbols-outlined !text-[18px]">security</span>
                            <h4 className="font-black text-[12px] uppercase tracking-wider">{t('product.safetyNote')}</h4>
                          </div>
                          <p className="text-[11px] text-[#856404] leading-relaxed font-bold">{t('product.safetyText')}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Related Ads */}
            <div className="mt-10 space-y-10">
              {product.isStore && storeAds.length > 0 && (
                <div className="space-y-5">
                  <div className="flex justify-between items-center px-2">
                    <h2 className="text-xl font-bold text-gray-900">{t('product.storeAds')}</h2>
                    <Link href={ROUTES.STORE_DETAIL(product.storeSlug || '')} className="text-primary text-sm font-bold hover:underline flex items-center gap-1">{t('product.showAll')} <span className="material-symbols-outlined !text-[18px]">chevron_right</span></Link>
                  </div>
                  <ProductGrid products={storeAds} title="" emptyMessage="" />
                </div>
              )}
              {(similarVipProducts.length > 0 || similarNormalProducts.length > 0) && (
                <div className="space-y-5">
                  <div className="flex justify-between items-center px-2">
                    <h2 className="text-xl font-bold text-gray-900">{t('product.similarAds')}</h2>
                    <Link
                      href={product.childCategorySlug && product.childCategorySlug !== product.parentCategorySlug
                        ? ROUTES.SUBCATEGORY(product.parentCategorySlug || '', product.childCategorySlug)
                        : ROUTES.CATEGORY(product.parentCategorySlug || '')}
                      className="text-primary text-sm font-bold hover:underline flex items-center gap-1"
                    >
                      {t('product.showAll')} <span className="material-symbols-outlined !text-[18px]">chevron_right</span>
                    </Link>
                  </div>
                  {similarVipProducts.length > 0 && <ProductGrid products={similarVipProducts} title="" emptyMessage="" />}
                  {similarNormalProducts.length > 0 && <ProductGrid products={similarNormalProducts} title="" emptyMessage="" />}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Banner */}
        <aside className="hidden xl:block flex-1 min-w-[160px] 2xl:min-w-[200px]">
          <div className="sticky top-[64px] h-[calc(100vh-64px)] w-full">
            <BannerAd
              position={AdPosition.RightSidebar}
              categoryId={product.categoryId}
              cityId={product.cityId}
              className="w-full h-full !rounded-none"
              noBoard
            />
          </div>
        </aside>
      </div>

      {/* Modals */}
      {isLightboxOpen && (
        <div className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex flex-col">
          <div className="flex items-center justify-between p-4 text-white border-b border-white/10">
            <div className="flex flex-col">
              <h4 className="font-bold text-lg truncate max-w-[300px] md:max-w-xl">{product.title}</h4>
              <p className="text-primary font-bold">{formatPrice(product.price)}</p>
            </div>
            <button onClick={() => setIsLightboxOpen(false)} className="size-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"><span className="material-symbols-outlined !text-[32px]">close</span></button>
          </div>
          <div className="flex-1 relative flex items-center justify-center p-4">
            <button className="swiper-button-prev-modal absolute left-4 z-10 size-14 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"><span className="material-symbols-outlined !text-[40px]">chevron_left</span></button>
            <div className="w-full h-full">
              <Swiper onSwiper={setLightboxSwiper} modules={[Navigation, Pagination, FreeMode]} navigation={{ prevEl: '.swiper-button-prev-modal', nextEl: '.swiper-button-next-modal' }} initialSlide={activeImageIndex} onSlideChange={(s) => setActiveImageIndex(s.realIndex)} className="w-full h-full" spaceBetween={30}>
                {images.map((img, idx) => (
                  <SwiperSlide key={idx} className="flex items-center justify-center">
                    <div className="relative w-full h-full"><Image src={img} alt={product.title} title={product.title} fill className="object-contain" /></div>
                  </SwiperSlide>
                ))}
              </Swiper>
            </div>
            <button className="swiper-button-next-modal absolute right-4 z-10 size-14 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"><span className="material-symbols-outlined !text-[40px]">chevron_right</span></button>
          </div>
          <div className="p-6 bg-black/40 backdrop-blur-xl flex justify-center overflow-x-auto">
            <div className="flex gap-3">
              {images.map((img, idx) => (
                <div key={idx} onClick={() => { setActiveImageIndex(idx); lightboxSwiper?.slideTo(idx); }} className={`relative size-20 rounded-lg overflow-hidden cursor-pointer border-2 transition-all ${activeImageIndex === idx ? 'border-primary' : 'border-transparent opacity-50'}`}>
                  <Image src={img} alt={product.title} title={product.title} fill className="object-cover" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {product && (
        <>
          <PromoteAdModal isOpen={isPromoteModalOpen} onClose={() => setIsPromoteModalOpen(false)} adId={product.id} />
          <SpecialPromoteAdModal isOpen={isSpecialPromoteModalOpen} onClose={() => setIsSpecialPromoteModalOpen(false)} adId={product.id} />
        </>
      )}
      <ReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        targetId={id}
        type="ad"
      />

      {/* Mobile Sticky Action Bar */}
      <div
        className={`lg:hidden fixed bottom-0 left-0 right-0 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] z-[110] flex gap-3 transition-all duration-300 ease-in-out ${isLightboxOpen ? 'translate-y-full opacity-0 pointer-events-none' : ''}`}
      >
        {showFullPhone ? (
          <a
            href={`tel:${formatAzPhoneForTel(product.phoneNumber)}`}
            className="flex-1 flex items-center justify-center gap-2 h-14 bg-[#22C55E] text-white rounded-2xl font-black uppercase text-sm shadow-[0_10px_25px_rgba(34,197,94,0.3)] active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined !text-[20px]">call</span>
            {t('product.call')}
          </a>
        ) : (
          <button
            onClick={() => setShowFullPhone(true)}
            className="flex-1 flex items-center justify-center gap-2 h-14 bg-[#22C55E] text-white rounded-2xl font-black uppercase text-sm shadow-[0_10px_25px_rgba(34,197,94,0.3)] active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined !text-[20px]">call</span>
            {t('product.call')}
          </button>
        )}
        <button
          onClick={handleStartChat}
          className="flex-1 flex items-center justify-center gap-2 h-14 bg-[#3B82F6] text-white rounded-2xl font-black uppercase text-sm shadow-[0_10px_25px_rgba(59,130,246,0.3)] active:scale-95 transition-all"
        >
          <span className="material-symbols-outlined !text-[20px]">chat</span>
          {t('product.sendMessage')}
        </button>
      </div>
    </main>
  );
}
