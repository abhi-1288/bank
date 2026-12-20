import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function SearchForm({ placeholder = "Search…", defaultValue = "" }: { placeholder?: string; defaultValue?: string }) {
  return (
    <form method="get" className="flex w-full max-w-sm items-center gap-2">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" aria-hidden />
        <Input name="q" defaultValue={defaultValue} placeholder={placeholder} className="pl-10" />
      </div>
      <Button type="submit" size="md">Search</Button>
    </form>
  );
}
