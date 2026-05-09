import { Product } from "./product";

export type ProductWithStock = Product & {
    count: number;
};