import { NextResponse } from "next/server";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const cleanId = id.replace(/[^0-9]/g, "");
  if (!cleanId) {
    return NextResponse.json({ error: "ID de maço invàlid" }, { status: 400 });
  }

  try {
    // Try public decklist first, then public deck
    let res = await fetch(`https://marvelcdb.com/api/public/decklist/${cleanId}.json`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) {
      res = await fetch(`https://marvelcdb.com/api/public/deck/${cleanId}.json`, {
        next: { revalidate: 300 },
      });
    }
    if (!res.ok) {
      return NextResponse.json(
        { error: `No s'ha trobat cap maço públic amb l'ID ${cleanId} a MarvelCDB` },
        { status: 404 }
      );
    }

    const data = await res.json();
    let aspect = "justice";
    if (typeof data.meta === "string") {
      try {
        const parsed = JSON.parse(data.meta);
        if (parsed.aspect) aspect = parsed.aspect;
      } catch {
        // ignore
      }
    }

    return NextResponse.json({
      id: data.id,
      name: data.name,
      hero_code: data.hero_code,
      hero_name: data.hero_name,
      aspect,
      slots: data.slots ?? {},
    });
  } catch (err) {
    console.error("Failed to fetch decklist:", err);
    return NextResponse.json(
      { error: "Error en connectar amb MarvelCDB" },
      { status: 500 }
    );
  }
}
