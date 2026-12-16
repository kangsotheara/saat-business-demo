import type { DetergentChannel, DetergentTankReading } from './detergent.ts';
import type { MachineTelemetryPreview } from './developer-preview.ts';

export type Lang = 'km' | 'en' | 'vi' | 'lo';
export type Currency = 'USD' | 'KHR' | 'VND' | 'LAK';
export type Market = 'KH' | 'VN' | 'LA';
export type LocalizedText = readonly [string, string, string?, string?];
export type Kind = 'water' | 'ice' | 'coffee' | 'detergent' | 'snack' | 'condom' | 'mini' | 'protein' | 'wallMount' | 'helmet' | 'shoe' | 'noodle' | 'wash' | 'ev' | 'other';
export type MachineStatus = 'online' | 'offline';
export type Scenario = 'normal' | 'offline' | 'empty' | 'error';

export interface WaterFilterStage { name: string; replaced: string; due: string }
export interface RevenueRecipient { userId: string; basisPoints: number }
export interface VendingControls {
  operationEnabled: boolean;
  locationName: string;
}
export interface WaterSettings extends VendingControls {
  pricePerLitre: number;
  recipients: RevenueRecipient[];
}
export interface IceSettings extends VendingControls { pricePerKg: number; priceCurrency?: Currency }
export type WaterSettingsByMachine = Partial<Record<string, WaterSettings>>;
export type IceSettingsByMachine = Partial<Record<string, IceSettings>>;
export interface MiniVendingProfile { channelCount: 4 | 8; billAcceptor: boolean }
export interface FullSizeVendingProfile { channelCount: number; cooling: boolean }
export interface IceProfile { filters: WaterFilterStage[]; defaults: IceSettings }
export interface WaterProfile {
  filters: WaterFilterStage[];
  defaults: WaterSettings;
  ownerCanEditSettings: boolean;
}

export type MachineDelegatedRole = 'manager' | 'viewer';

export interface Machine {
  device?:import('./portfolio.ts').Device;
  id: string;
  name: string;
  kind: Kind;
  location: string | null;
  currency: Currency;
  share: number;
  status: MachineStatus;
  attention: boolean;
  lastSync: string;
  uptime?: number;
  installed: string;
  warrantyUntil: string;
  maintenance?: { last: string; next: string };
  water?: WaterProfile;
  ice?: IceProfile;
  mini?: MiniVendingProfile;
  fullSizeVending?: FullSizeVendingProfile;
  lockerCount?: number;
  detergentTanks?: Partial<Record<DetergentChannel, DetergentTankReading>>;
  measure?: { code: 'cups' | 'stock' | 'cycles' | 'power' | 'level'; value: number };
  preview?: MachineTelemetryPreview;
  delegatedRole?: MachineDelegatedRole;
}

export interface BusinessLocation {
  id: string;
  name: string;
  km: string;
  address: LocalizedText;
  pin?: { x: number; y: number; lat?: number; lng?: number };
}

export interface Transaction {
  unit?:import('./workspaces.ts').Unit;
  site?:string|null;
  id: string;
  machineId: string;
  day: string;
  time: string;
  currency: Currency;
  gross: number;
  owner: number;
  quantity: number;
  payment: 'digital' | 'cash';
  menuItemId?: string;
  detergentChannel?: DetergentChannel;
  itemName?: string;
}
export interface Supply {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  kinds: Kind[];
  price: number;
  prices?: Partial<Record<Currency, number>>;
  deliveryUnits?: number;
  art: number;
}
export interface MapPoint { lat: number; lng: number }
export interface DeliveryAddress { id: string; name: string; address: string; pin: MapPoint }
export type OrderStatus = 'awaitingPayment' | 'pendingConfirmation' | 'confirmed' | 'shipping' | 'delivered';
export interface OrderEvent { status: OrderStatus; at: string }
export interface OrderLine {
  id: string;
  quantity: number;
  unitPrice?: number;
  name?: LocalizedText;
  art?: number;
  deliveryUnits?: number;
}
export interface Order {
  id: string;
  day: string;
  status: OrderStatus;
  address: string;
  currency?: Currency;
  market?: Market;
  deliveryAddress?: DeliveryAddress;
  phone?: string;
  deliveryFee?: number;
  events?: OrderEvent[];
  deliveryProof?: string;
  lines: OrderLine[];
}
export type ServiceStatus = 'pending' | 'accepted' | 'remote' | 'assigned' | 'repair' | 'completed' | 'cancelled';
export type ServiceActor = 'owner' | 'platform' | 'technician';
export type ServiceChannel = 'remote' | 'onsite';

export interface ServiceUpdate { status: ServiceStatus; at?: string; actor?: ServiceActor; note?: string }
export interface ServiceMessage { actor: 'owner' | 'platform'; text: string; at: string }
export interface ServiceReport { channel: ServiceChannel; summary: string; at: string; author?: string }

export interface Ticket {
  id: string;
  machineId?: string;
  day: string;
  category: string;
  status: ServiceStatus;
  notes?: string;
  technician?: string;
  photos?: string[];
  updates?: ServiceUpdate[];
  messages?: ServiceMessage[];
  report?: ServiceReport;
}
export interface Alert {
  id: string;
  category: 'machines' | 'service' | 'payments' | 'orders' | 'news';
  code: string;
  day: string;
  destination: string;
  context?: string;
}
export interface Bank { id: string; name: string; suffix: string }
export interface Withdrawal { id: string; day: string; currency: Currency; amount: number; bank: string }
export interface BusinessData {
  machines: Machine[];
  transactions: Transaction[];
  orders: Order[];
  tickets: Ticket[];
  alerts: Alert[];
}
