import { getCollection } from 'astro:content';

// All photo series, in display order.
export const getSeries = async () => (await getCollection('series')).sort((a, b) => a.data.order - b.data.order);

// Stand-ins until a series has real photos: gradient tiles in these shapes.
export const placeholderRatios = ['3/4', '1/1', '4/3', '2/3', '16/9', '4/5', '3/2', '1/1', '2/3'];

// Placeholder gradient for the nth tile of a series.
export const placeholder = (seriesIndex: number, i: number) =>
  `background: linear-gradient(${i * 40}deg, hsl(${(seriesIndex * 60 + i * 47) % 360} 65% 50%), hsl(${(seriesIndex * 60 + i * 47 + 50) % 360} 55% 18%))`;
