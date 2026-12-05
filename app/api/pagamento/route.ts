import { montarPedido, normalizarWhatsApp } from "../../../lib/pagamento-catalogo";
import {
  criarCheckout,
  emailValido,
  novaReferencia,
  origemDoSite,
} from "../../../lib/mercado-pago";

export const dynamic = "force-dynamic";

function voltarPara(origem: string, caminho: string) {
  return Response.redirect(new URL(caminho, origem).href, 303);
}

// Recebe o formulário do pacote escolhido, cria o pedido no Mercado Pago
// e redireciona o cliente para a página de pagamento (Pix ou cartão, valor total).
export async function POST(request: Request) {
  const origem = origemDoSite(request);

  let formulario: FormData;
  try {
    formulario = await request.formData();
  } catch {
    return voltarPara(origem, "/pagamento?erro=pedido");
  }

  const pedido = montarPedido(
    formulario.get("pacote"),
    formulario.get("quantidade"),
    formulario.get("formato"),
  );
  const email = String(formulario.get("email") ?? "").trim().toLowerCase();
  // WhatsApp e e-mail são obrigatórios: é por eles que a equipe envia a prévia e fala com o cliente.
  const whatsapp = normalizarWhatsApp(formulario.get("whatsapp"));
  if (!pedido || !emailValido(email) || !whatsapp) return voltarPara(origem, "/pagamento?erro=pedido");

  try {
    const link = await criarCheckout(pedido, { email, whatsapp }, origem, novaReferencia());
    return Response.redirect(link, 303);
  } catch (erro) {
    console.error("[pagamento]", erro instanceof Error ? erro.message : erro);
    return voltarPara(origem, "/pagamento?erro=checkout");
  }
}

export function GET(request: Request) {
  return voltarPara(origemDoSite(request), "/#formatos");
}
