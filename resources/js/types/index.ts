import { LucideIcon } from 'lucide-react';

export type Role = 'customer' | 'cashier' | 'admin' | 'owner';

export interface User {
    id: number;
    name: string;
    email: string;
    role: Role;
    tier: { name: string; slug: string; color: string } | null;
    points: number;
    email_verified_at: string | null;
    avatar?: string;
    [key: string]: unknown;
}

export interface Auth {
    user: User;
}

export interface NotificationItem {
    id: string;
    read: boolean;
    at: string;
    kind: string;
    title: string;
    body: string;
    url?: string | null;
}

export interface SharedData {
    name: string;
    auth: Auth;
    flash: { success: string | null; error: string | null };
    notifications: { unread: number; latest: NotificationItem[] } | null;
    shift: { id: number; opened_at: string } | null;
    errors: Record<string, string>;
    [key: string]: unknown;
}

export interface BreadcrumbItem {
    title: string;
    href: string;
}
export interface NavGroup {
    title: string;
    items: NavItem[];
}
export interface NavItem {
    title: string;
    url: string;
    icon?: LucideIcon | null;
    isActive?: boolean;
}

export interface Paginated<T> {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    from: number | null;
    to: number | null;
    links: { url: string | null; label: string; active: boolean }[];
}

export interface LiveSession {
    id: number;
    code: string;
    status: 'running' | 'paused' | 'ended';
    name: string;
    is_member: boolean;
    reservation_code: string | null;
    started_at: string;
    paused_at: string | null;
    paused_seconds: number;
    planned_minutes: number | null;
    expected_end: string;
    overdue: boolean;
}

export interface PoolTable {
    id: number;
    code: string;
    name: string;
    type: 'regular' | 'vip';
    zone: string;
    status: 'available' | 'occupied' | 'maintenance';
    capacity: number;
    x: number;
    y: number;
    rotation: number;
    is_active: boolean;
    notes: string | null;
    cloth_color: string | null;
    session: LiveSession | null;
}

export interface Reservation {
    id: number;
    code: string;
    status: 'pending_payment' | 'confirmed' | 'checked_in' | 'completed' | 'cancelled' | 'no_show' | 'expired';
    starts_at: string;
    ends_at: string;
    duration_minutes: number;
    party_size: number;
    quoted_amount: number;
    discount_amount: number;
    prepaid_amount: number;
    hold_expires_at: string | null;
    cancel_reason: string | null;
    notes: string | null;
    can_cancel: boolean;
    table: { code: string; name: string; type: string } | null;
    customer: { id: number; name: string; email: string } | null;
    created_at: string;
}

export interface Product {
    id: number;
    sku: string;
    name: string;
    description: string | null;
    price: number;
    cost: number;
    stock: number;
    low_stock_threshold: number;
    is_active: boolean;
    image_url: string | null;
    category_id: number;
    category: string | null;
    is_low: boolean;
}

export interface MenuCategory {
    id: number;
    name: string;
    products: Product[];
}

export interface Order {
    id: number;
    code: string;
    channel: string;
    status: string;
    subtotal: number;
    created_at: string;
    items: { id: number; name: string; quantity: number; unit_price: number; line_total: number }[];
}

export interface Bill {
    table_amount: number;
    fnb_amount: number;
    other_amount: number;
    subtotal: number;
    member_discount: number;
    promo_discount: number;
    tax_amount: number;
    gross: number;
    prepaid_credit: number;
    total: number;
    promo_error: string | null;
}

export interface InvoiceRow {
    id: number;
    number: string;
    type: string;
    status: 'paid' | 'void' | 'refunded';
    customer_name: string | null;
    cashier: string | null;
    total: number;
    table_amount: number;
    fnb_amount: number;
    paid_at: string | null;
    methods: string[];
}

export interface TournamentCard {
    id: number;
    slug: string;
    name: string;
    format: 'single_elimination' | 'round_robin';
    game: string;
    status: 'draft' | 'registration' | 'ongoing' | 'completed' | 'cancelled';
    max_players: number;
    entry_fee: number;
    prize_pool: number;
    race_to: number;
    registration_closes_at: string;
    starts_at: string;
    registered: number;
    description: string | null;
    champion: string | null;
}

export interface TournamentMatch {
    id: number;
    round: number;
    position: number;
    status: 'pending' | 'ready' | 'completed' | 'bye';
    player1: { id: number; name: string } | null;
    player2: { id: number; name: string } | null;
    score1: number | null;
    score2: number | null;
    winner_id: number | null;
    table: string | null;
}

export interface TournamentDetail extends TournamentCard {
    rules: string | null;
    players: { user_id: number; name: string; seed: number | null }[];
    matches: TournamentMatch[];
    standings: { user_id: number; name: string; played: number; won: number; lost: number; frames_for: number; frames_against: number; diff: number }[];
}
