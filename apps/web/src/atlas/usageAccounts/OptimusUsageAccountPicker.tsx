// [Optimus] O2 : choix du compte dont la page Utilisation montre le détail. Absent s'il n'y en a qu'un.
import { Toggle, ToggleGroup } from "../../components/ui/toggle-group";

const ALL = "tous";
const valueOf = (name: string) => `compte:${name}`;

export function OptimusUsageAccountPicker({
  choices,
  selected,
  onSelect,
}: {
  readonly choices: readonly string[];
  readonly selected: string | null;
  readonly onSelect: (account: string | null) => void;
}) {
  if (choices.length === 0) return null;
  return (
    <div data-atlas="O2" className="flex">
      <ToggleGroup
        aria-label="Compte"
        variant="segmented"
        value={[selected === null ? ALL : valueOf(selected)]}
        onValueChange={(next) => {
          const value = next[0];
          if (value) onSelect(choices.find((name) => valueOf(name) === value) ?? null);
        }}
      >
        <Toggle value={ALL}>Tous les comptes</Toggle>
        {choices.map((name) => (
          <Toggle key={name} value={valueOf(name)}>
            {name}
          </Toggle>
        ))}
      </ToggleGroup>
    </div>
  );
}
