export type ModuleSlug =
  | 'sharingan-ai'
  | 'obito-socrates'
  | 'kamui-library'
  | 'curriculum'
  | 'scrolls'
  | 'shinobi-missions'
  | 'tsukuyomi'
  | 'hokage-exam'
  | 'training-ground'
  | 'shinobi-quest'
  | 'rinnegan'
  | 'akatsuki';

export interface AcademyModuleMeta {
  slug: ModuleSlug;
  title: string;
  description: string;
  phaseStatus: 'planned' | 'active';
}
