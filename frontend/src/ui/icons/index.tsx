import type { ComponentProps } from 'react'
import {
  ArrowDownUp,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  Armchair,
  Bell,
  BellOff,
  BellRing,
  Bookmark,
  CakeSlice,
  Printer,
  Building2,
  BusFront,
  CircleAlert,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudOff,
  Compass,
  Coffee,
  Copy,
  CookingPot,
  CircleDot,
  CupSoda,
  DoorOpen,
  Droplets,
  Download,
  EllipsisVertical,
  ExternalLink,
  FileText,
  Flame,
  Folder,
  Footprints,
  GripVertical,
  Info,
  ListFilter,
  Map,
  MapPin,
  MapPinPlus,
  LocateFixed,
  LocateOff,
  Microwave,
  Minus,
  Monitor,
  MoreHorizontal,
  Navigation,
  Palette,
  Package,
  Pencil,
  Plus,
  Popcorn,
  Moon,
  Refrigerator,
  RotateCw,
  Route,
  Search,
  Settings,
  ShoppingBag,
  Star,
  Sun,
  Toilet,
  Trash2,
  TreePine,
  TriangleAlert,
  Utensils,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export type IconProps = ComponentProps<typeof Search>

function renderDecorativeIcon(Icon: LucideIcon, props: IconProps) {
  return <Icon aria-hidden="true" focusable="false" {...props} />
}

export function ArrowDownUpIcon(props: IconProps) {
  return renderDecorativeIcon(ArrowDownUp, props)
}

export function ArrowRightIcon(props: IconProps) {
  return renderDecorativeIcon(ArrowRight, props)
}

export function ArrowUpRightIcon(props: IconProps) {
  return renderDecorativeIcon(ArrowUpRight, props)
}

export function ArrowLeftIcon(props: IconProps) {
  return renderDecorativeIcon(ArrowLeft, props)
}

export function ArrowLeftRightIcon(props: IconProps) {
  return renderDecorativeIcon(ArrowLeftRight, props)
}

export function ArmchairIcon(props: IconProps) {
  return renderDecorativeIcon(Armchair, props)
}

export function PrinterIcon(props: IconProps) {
  return renderDecorativeIcon(Printer, props)
}

export function BuildingIcon(props: IconProps) {
  return renderDecorativeIcon(Building2, props)
}

export function RoomIcon(props: IconProps) {
  return renderDecorativeIcon(DoorOpen, props)
}

export function BusIcon(props: IconProps) {
  return renderDecorativeIcon(BusFront, props)
}

export function BellIcon(props: IconProps) {
  return renderDecorativeIcon(Bell, props)
}

export function BellOffIcon(props: IconProps) {
  return renderDecorativeIcon(BellOff, props)
}

export function BellRingIcon(props: IconProps) {
  return renderDecorativeIcon(BellRing, props)
}

export function BookmarkIcon(props: IconProps) {
  return renderDecorativeIcon(Bookmark, props)
}

export function ChevronDownIcon(props: IconProps) {
  return renderDecorativeIcon(ChevronDown, props)
}

export function ChevronLeftIcon(props: IconProps) {
  return renderDecorativeIcon(ChevronLeft, props)
}

export function ChevronRightIcon(props: IconProps) {
  return renderDecorativeIcon(ChevronRight, props)
}

export function CheckIcon(props: IconProps) {
  return renderDecorativeIcon(Check, props)
}

export function AlertCircleIcon(props: IconProps) {
  return renderDecorativeIcon(CircleAlert, props)
}

export function TriangleAlertIcon(props: IconProps) {
  return renderDecorativeIcon(TriangleAlert, props)
}

export function CloudOffIcon(props: IconProps) {
  return renderDecorativeIcon(CloudOff, props)
}

export function CompassIcon(props: IconProps) {
  return renderDecorativeIcon(Compass, props)
}

export function CoffeeIcon(props: IconProps) {
  return renderDecorativeIcon(Coffee, props)
}

export function CupSodaIcon(props: IconProps) {
  return renderDecorativeIcon(CupSoda, props)
}

export function CakeSliceIcon(props: IconProps) {
  return renderDecorativeIcon(CakeSlice, props)
}

export function DropletsIcon(props: IconProps) {
  return renderDecorativeIcon(Droplets, props)
}

export function PackageIcon(props: IconProps) {
  return renderDecorativeIcon(Package, props)
}

/** A shopping bag: goods being carried away, distinct from a delivered parcel. */
export function ShoppingBagIcon(props: IconProps) {
  return renderDecorativeIcon(ShoppingBag, props)
}

export function PopcornIcon(props: IconProps) {
  return renderDecorativeIcon(Popcorn, props)
}

export function CircleDotIcon(props: IconProps) {
  return renderDecorativeIcon(CircleDot, props)
}

export function EllipsisVerticalIcon(props: IconProps) {
  return renderDecorativeIcon(EllipsisVertical, props)
}

export function ExternalLinkIcon(props: IconProps) {
  return renderDecorativeIcon(ExternalLink, props)
}

export function FootprintsIcon(props: IconProps) {
  return renderDecorativeIcon(Footprints, props)
}

export function FolderIcon(props: IconProps) {
  return renderDecorativeIcon(Folder, props)
}

export function GripVerticalIcon(props: IconProps) {
  return renderDecorativeIcon(GripVertical, props)
}

export function LocateIcon(props: IconProps) {
  return renderDecorativeIcon(LocateFixed, props)
}

export function ListFilterIcon(props: IconProps) {
  return renderDecorativeIcon(ListFilter, props)
}

export function RefreshIcon(props: IconProps) {
  return renderDecorativeIcon(RotateCw, props)
}

export function MapPinIcon(props: IconProps) {
  return renderDecorativeIcon(MapPin, props)
}

/** A pin with a plus beside it: contributing a new location rather than showing one. */
export function MapPinPlusIcon(props: IconProps) {
  return renderDecorativeIcon(MapPinPlus, props)
}

export function MoreHorizontalIcon(props: IconProps) {
  return renderDecorativeIcon(MoreHorizontal, props)
}

export function MapIcon(props: IconProps) {
  return renderDecorativeIcon(Map, props)
}

export function NavigationIcon(props: IconProps) {
  return renderDecorativeIcon(Navigation, props)
}

export function PaletteIcon(props: IconProps) {
  return renderDecorativeIcon(Palette, props)
}
export function PlusIcon(props: IconProps) {
  return renderDecorativeIcon(Plus, props)
}

export function MinusIcon(props: IconProps) {
  return renderDecorativeIcon(Minus, props)
}

export function RouteIcon(props: IconProps) {
  return renderDecorativeIcon(Route, props)
}

export function MoonIcon(props: IconProps) {
  return renderDecorativeIcon(Moon, props)
}

export function MonitorIcon(props: IconProps) {
  return renderDecorativeIcon(Monitor, props)
}

export function InfoIcon(props: IconProps) {
  return renderDecorativeIcon(Info, props)
}

export function SunIcon(props: IconProps) {
  return renderDecorativeIcon(Sun, props)
}

export function ToiletIcon(props: IconProps) {
  return renderDecorativeIcon(Toilet, props)
}

export function UtensilsIcon(props: IconProps) {
  return renderDecorativeIcon(Utensils, props)
}

/** Two overlapping sheets: photocopying, as distinct from printing a fresh document. */
export function CopyIcon(props: IconProps) {
  return renderDecorativeIcon(Copy, props)
}

/** A pot over heat: food cooked to order. */
export function CookingPotIcon(props: IconProps) {
  return renderDecorativeIcon(CookingPot, props)
}

/** An open flame: food served hot rather than pre-packaged. */
export function FlameIcon(props: IconProps) {
  return renderDecorativeIcon(Flame, props)
}

export function MicrowaveIcon(props: IconProps) {
  return renderDecorativeIcon(Microwave, props)
}

/** A fridge: chilled or pre-packaged stock. */
export function RefrigeratorIcon(props: IconProps) {
  return renderDecorativeIcon(Refrigerator, props)
}

export function TreePineIcon(props: IconProps) {
  return renderDecorativeIcon(TreePine, props)
}

export function SearchIcon(props: IconProps) {
  return renderDecorativeIcon(Search, props)
}

export function SettingsIcon(props: IconProps) {
  return renderDecorativeIcon(Settings, props)
}

export function FileTextIcon(props: IconProps) {
  return renderDecorativeIcon(FileText, props)
}

export interface FavoriteIconProps extends IconProps {
  readonly filled: boolean
}

export function FavoriteIcon({ filled, ...props }: FavoriteIconProps) {
  return renderDecorativeIcon(Star, {
    ...props,
    fill: filled ? 'currentColor' : 'none',
    strokeWidth: 2,
  })
}

export function CloseIcon(props: IconProps) {
  return renderDecorativeIcon(X, props)
}

export function PencilIcon(props: IconProps) {
  return renderDecorativeIcon(Pencil, props)
}

export function TrashIcon(props: IconProps) {
  return renderDecorativeIcon(Trash2, props)
}

export function DownloadIcon(props: IconProps) {
  return renderDecorativeIcon(Download, props)
}

export function ClockIcon(props: IconProps) {
  return renderDecorativeIcon(Clock, props)
}

export function LocateOffIcon(props: IconProps) {
  return renderDecorativeIcon(LocateOff, props)
}
