import { BicepsFlexed, Building2, Dumbbell, Flower2, HeartPulse, House, PersonStanding, Repeat, Zap } from "lucide-react";
import type { ReactNode } from "react";
import type { Equipment, WorkoutType } from "./types";

export const TYPE_ICONS: Record<WorkoutType, ReactNode> = {
  strength: <Dumbbell />,
  hypertrophy: <BicepsFlexed />,
  cardio: <HeartPulse />,
  hiit: <Zap />,
  circuit: <Repeat />,
  mobility: <PersonStanding />,
  yoga: <Flower2 />,
};

export const EQUIPMENT_ICONS: Record<Equipment, ReactNode> = {
  full_gym: <Building2 />,
  dumbbells: <Dumbbell />,
  home_basic: <House />,
  bodyweight: <PersonStanding />,
};
