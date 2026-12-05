import { Button, Input, Select } from "../../design-system";
import { PRIORITIES } from "../../types";

export const UNASSIGNED = "__unassigned__";

export interface Filters {
  query: string;
  assignee: string; // "" = everyone, UNASSIGNED, or a name
  priority: string; // "" = any, or a Priority
}

export const NO_FILTERS: Filters = { query: "", assignee: "", priority: "" };

export const isFiltering = (f: Filters) => f.query.trim() !== "" || f.assignee !== "" || f.priority !== "";

interface Props {
  filters: Filters;
  assignees: string[];
  onChange: (next: Filters) => void;
}

/** Search + assignee + priority filters shown above the board columns. */
export default function FilterBar({ filters, assignees, onChange }: Props) {
  return (
    <div className="filter-bar" role="search">
      <Input
        type="search"
        className="filter-bar__search"
        aria-label="Search cards"
        placeholder="Search cards…"
        value={filters.query}
        onChange={(e) => onChange({ ...filters, query: e.target.value })}
      />
      <Select
        className="filter-bar__select"
        aria-label="Filter by assignee"
        value={filters.assignee}
        onChange={(e) => onChange({ ...filters, assignee: e.target.value })}
      >
        <option value="">All assignees</option>
        <option value={UNASSIGNED}>Unassigned</option>
        {assignees.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </Select>
      <Select
        className="filter-bar__select"
        aria-label="Filter by priority"
        value={filters.priority}
        onChange={(e) => onChange({ ...filters, priority: e.target.value })}
      >
        <option value="">All priorities</option>
        {PRIORITIES.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </Select>
      {isFiltering(filters) && (
        <Button variant="ghost" onClick={() => onChange(NO_FILTERS)}>
          Clear filters
        </Button>
      )}
    </div>
  );
}
