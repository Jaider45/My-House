import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { abrirAcceso, rutaMetadatos, urlApp } from "@/lib/conector/acceso";
import { INSTRUCCIONES, registrarHerramientas } from "@/lib/conector/herramientas";

/**
 * Conector de My House para Claude (MCP por HTTP, decisión 61). Sin estado: cada petición abre la sesión con el token
 * OAuth de la persona, arma el servidor con sus herramientas y responde en JSON. Sin token responde 401 con la
 * dirección de los metadatos, para que Claude inicie el ingreso con My House.
 */
export const maxDuration = 60;

async function atender(request: Request): Promise<Response> {
  const acceso = await abrirAcceso(request);
  if (!("ctx" in acceso)) {
    const metadatos = `${urlApp(request)}${rutaMetadatos}`;
    return Response.json(
      { jsonrpc: "2.0", error: { code: -32001, message: acceso.mensaje }, id: null },
      {
        status: acceso.estado,
        headers: {
          "www-authenticate":
            acceso.estado === 401
              ? `Bearer resource_metadata="${metadatos}"`
              : `Bearer error="insufficient_scope", error_description="${acceso.mensaje.replace(/"/g, "'")}", resource_metadata="${metadatos}"`,
        },
      },
    );
  }
  const servidor = new McpServer({ name: "my-house", title: "My House", version: "1.0.0" }, { instructions: INSTRUCCIONES });
  registrarHerramientas(servidor, acceso.ctx);
  const transporte = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await servidor.connect(transporte);
  try {
    return await transporte.handleRequest(request);
  } finally {
    await servidor.close().catch(() => {});
  }
}

export const POST = atender;
export const GET = atender;
export const DELETE = atender;
