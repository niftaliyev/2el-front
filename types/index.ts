export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  createdAt: Date;
  isVerified: boolean;
}

export interface Location {
  id: string;
  city: string;
  cityRu?: string;
  region: string;
  country: string;
  latitude?: number;
  longitude?: number;
}

export interface Category {
  id: string;
  name: string;
  nameRu?: string;
  slug: string;
  icon?: string;
  image?: string;
  parentId?: string;
  isParent?: boolean;
  children?: Category[];
  productCount?: number;
  description?: string;
}

export interface Store {
  id: string;
  name: string;
  logo?: string;
  isVerified?: boolean;
}

export interface Product {
  id: string;
  title: string;
  pinCode: number;
  description: string;
  price: number;
  currency: string;
  images: string[];
  category: Category;
  subCategory?: Category;
  location: Location;
  seller: User;
  condition: 'new' | 'used';
  status: 'active' | 'sold' | 'reserved' | 'expired';
  viewCount: number;
  favoriteCount: number;
  createdAt: Date;
  updatedAt: Date;
  expiresAt?: Date;
  features?: Record<string, string | number | boolean>;
  isFeatured?: boolean;
  isPromoted?: boolean;
  isPremium?: boolean;
  isBoosted?: boolean;
  boostedAt?: Date;
  isFavourite?: boolean;
  store?: Store;
  parentCategorySlug?: string;
  childCategorySlug?: string;
}

export interface SearchFilters {
  query?: string;
  categoryId?: string;
  subCategoryId?: string;
  locationId?: string;
  cityId?: string;
  minPrice?: number;
  maxPrice?: number;
  condition?: Product['condition'];
  sortBy?: string;
  isDeliverable?: boolean;
  isStore?: boolean;
  phoneNumberPattern?: string;
  dynamicProperties?: Record<string, string>;
  userId?: string;
  page?: number;
  limit?: number;
  seoPageId?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  productId: string;
  content: string;
  isRead: boolean;
  createdAt: Date;
}

export interface Favorite {
  id: string;
  userId: string;
  productId: string;
  createdAt: Date;
}
