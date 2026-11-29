"use client";

import { Button } from "@/components/ui/button";

export default function PrintButtons() {
  return (
    <div className="flex gap-2">
      <Button size="sm" onClick={() => window.print()}>چاپ / ذخیره PDF</Button>
      <Button size="sm" variant="outline" onClick={() => window.close()}>بستن</Button>
    </div>
  );
}
