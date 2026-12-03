/*import { create } from "zustand";
import {persist} from "zustand/middleware";
import { cartItem, Product } from "../types";

interface cartState {
    item: cartItem[];
    addItem :(product: Product,Quantity?: number)=> void;
    removeItem: (productId: string)=> void;
    updateQuantity: (productId: string, quantity: number)=>void;
    clear: () => void;
    total: () => number;
}

export const useCartStore = create<CartStore>()(
    persist(
        (set,get) => ({
            items: [],

            addItem: (product, quantity = 1) =>
                set((state)=>{
                    const existing = state.items.find((i) => i.product.id === product.id);
                    if (existing){
                        return {
                            items: state.
                        }
                    }
                })
        })
    )
)
    */