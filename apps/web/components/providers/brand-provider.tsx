'use client';

import * as React from 'react';
import { BRANDS, type Brand } from '@/lib/brand';

const BrandContext = React.createContext<Brand>(BRANDS.zenvtu);

export function BrandProvider({
  brand,
  children,
}: {
  brand: Brand;
  children: React.ReactNode;
}) {
  return <BrandContext.Provider value={brand}>{children}</BrandContext.Provider>;
}

export function useBrand(): Brand {
  return React.useContext(BrandContext);
}
