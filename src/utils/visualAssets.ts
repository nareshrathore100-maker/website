import royalHero from '../assets/images/royal_fmcg_hero_1796495351475.jpg';
import paperCups from '../assets/images/royal_paper_cups_1796495351794.jpg';
import edibleOilGhee from '../assets/images/royal_oils_staples_1796495353022.jpg';
import beveragesSnacks from '../assets/images/royal_beverages_pantry_1796495353538.jpg';
import distributionHub from '../assets/images/royal_distribution_hub_1796495353191.jpg';
import type { Product } from '../types';

export const ERP_VISUALS = {
  royalHero,
  warehouseHero: royalHero,
  paperCups,
  edibleOilGhee,
  oilsStaples: edibleOilGhee,
  beveragesSnacks,
  beveragesPantry: beveragesSnacks,
  factoryDispatch: distributionHub,
  distributionHub,
};

export function getCategoryVisual(category?: string): string {
  const key = (category || '').toUpperCase();
  if (key.includes('PAPER') || key.includes('CUP') || key.includes('DISPOSABLE')) {
    return paperCups;
  }
  if (key.includes('OIL') || key.includes('GHEE') || key.includes('SPICE') || key.includes('GRAIN')) {
    return edibleOilGhee;
  }
  if (key.includes('BEVERAGE') || key.includes('CONFECTIONERY') || key.includes('SNACK') || key.includes('BISCUIT')) {
    return beveragesSnacks;
  }
  return royalHero;
}

export function getProductVisual(product?: Partial<Product> | null): string {
  if (!product) return beveragesSnacks;
  if (product.imageUrl && product.imageUrl.trim().length > 0) {
    return product.imageUrl;
  }
  const nameLower = `${product.name || ''} ${product.company || ''} ${product.description || ''}`.toLowerCase();
  if (nameLower.includes('cup') || nameLower.includes('paper') || nameLower.includes('disposable')) {
    return paperCups;
  }
  if (
    product.category === 'EDIBLE_OIL' ||
    product.category === 'GHEE' ||
    product.category === 'SPICES' ||
    product.category === 'GRAINS'
  ) {
    return edibleOilGhee;
  }
  if (product.category === 'BEVERAGES' || product.category === 'CONFECTIONERY') {
    return beveragesSnacks;
  }
  return beveragesSnacks;
}
