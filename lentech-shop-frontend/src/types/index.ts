export interface Product {//
    id: string;
    name: string;
    slug: string;
    description: string;
    price: number;
    image: string;
    stock: number;
    category:string;
}

export interface cartItem {
    product: Product;
    quantity: number;
}
export interface User{
    id: string;
    email: string;
    name:string;
}