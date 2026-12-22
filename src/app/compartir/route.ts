import { NextResponse, type NextRequest } from "next/server";

/**
 * Destino de «Compartir a My House» (share_target del manifest). Lo normal es que el service worker lo atienda sin
 * llegar aquí (guarda el archivo y abre Registrar). Si el SW aún no está activo, el archivo no se procesa en el
 * servidor (los bytes van directo al bucket, decisión 51): se abre Registrar → «Foto o PDF» para elegirlo a mano.
 */
export function POST(request: NextRequest) {
  return NextResponse.redirect(new URL("/rapido?modo=foto", request.url), 303);
}
