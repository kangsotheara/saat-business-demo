import {
  Box, Car, Coffee, CupSoda, Droplets, EvCharger, Footprints, Fuel, HardHat, Package, PanelTop,
  Snowflake, Soup, SprayCan, SquareParking, Store, WashingMachine, Wind, type LucideIcon,
} from 'lucide-react';
import type { MachineCategory } from './fleet';

export const categoryIcons: Record<MachineCategory, LucideIcon> = {
  water: Droplets,
  ice: Snowflake,
  coffee: Coffee,
  protein: CupSoda,
  wallMount: PanelTop,
  detergent: SprayCan,
  snack: Store,
  mini: Box,
  condom: Package,
  noodle: Soup,
  wash: WashingMachine,
  dryer: Wind,
  ev: EvCharger,
  bay: Car,
  vacuum: Wind,
  pump: Fuel,
  gate: SquareParking,
  helmet: HardHat,
  shoe: Footprints,
  other: Package,
};
