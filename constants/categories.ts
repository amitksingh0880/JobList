import type { CategoryKey } from './theme';
import { ThemeColors } from './theme';

export interface Category {
  key: CategoryKey;
  label: string;
  description: string;
  iconName: string;
  color: string;
}

export const JOB_CATEGORIES: Category[] = [
  {
    key: 'All',
    label: 'All Jobs',
    description: 'Every recruitment notice across central and state bodies',
    iconName: 'grid-outline',
    color: ThemeColors.categories.All,
  },
  {
    key: 'SSC',
    label: 'SSC',
    description: 'CGL, CHSL, MTS, GD Constable & Selection Posts',
    iconName: 'document-text-outline',
    color: ThemeColors.categories.SSC,
  },
  {
    key: 'UPSC',
    label: 'UPSC',
    description: 'Civil Services, NDA, CDS, CAPF & Central Commissions',
    iconName: 'ribbon-outline',
    color: ThemeColors.categories.UPSC,
  },
  {
    key: 'Railway',
    label: 'Railway',
    description: 'RRB NTPC, ALP, Group D, Technician & RRC Drives',
    iconName: 'train-outline',
    color: ThemeColors.categories.Railway,
  },
  {
    key: 'Banking',
    label: 'Banking',
    description: 'IBPS, SBI, RBI, NABARD & Insurance recruitments',
    iconName: 'cash-outline',
    color: ThemeColors.categories.Banking,
  },
  {
    key: 'Police',
    label: 'Police',
    description: 'State Police, SI, Constable, BSF, CRPF & CISF',
    iconName: 'shield-half-outline',
    color: ThemeColors.categories.Police,
  },
  {
    key: 'Teaching',
    label: 'Teaching',
    description: 'TET, CTET, TGT, PGT, Lecturer & Faculty roles',
    iconName: 'school-outline',
    color: ThemeColors.categories.Teaching,
  },
  {
    key: 'Defence',
    label: 'Defence',
    description: 'Indian Army, Navy, Air Force & Agniveer entries',
    iconName: 'shield-outline',
    color: ThemeColors.categories.Defence,
  },
  {
    key: 'State',
    label: 'State PSC',
    description: 'State commissions, boards, courts & local departments',
    iconName: 'business-outline',
    color: ThemeColors.categories.State,
  },
];

export const JOB_TABS = [
  { key: 'latest', label: 'Latest Jobs', shortLabel: 'Latest', color: ThemeColors.primaryLight },
  { key: 'results', label: 'Results', shortLabel: 'Results', color: ThemeColors.accent },
  { key: 'admit_card', label: 'Admit Cards', shortLabel: 'Admit', color: ThemeColors.accentPeach },
  { key: 'answer_key', label: 'Answer Keys', shortLabel: 'Keys', color: ThemeColors.accentBlue },
] as const;

export type JobTabKey = (typeof JOB_TABS)[number]['key'];

export const QUICK_SEARCH_TERMS = [
  'SSC',
  'UPSC',
  'Railway',
  'Banking',
  'Police',
  'Teaching',
  'Defence',
  'UPSSSC',
] as const;
