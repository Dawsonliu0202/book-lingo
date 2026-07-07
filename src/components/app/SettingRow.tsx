import type { ReactNode } from "react";

interface SettingRowProps {
  label: string;
  description?: string;
  control: ReactNode;
}

export function SettingRow({ label, description, control }: SettingRowProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-ui-border py-4 last:border-b-0 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {description ? (
          <p className="mt-1 text-sm text-ui-text-secondary">{description}</p>
        ) : null}
      </div>
      <div>{control}</div>
    </div>
  );
}

