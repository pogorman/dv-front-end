/** What every record panel is given. */
export interface PanelProps {
  id: string;
  onClose: () => void;
  /** Set when the panel was opened from another record's panel */
  onBack?: () => void;
}
