"use client";

import { useEffect, useState } from "react";
import { trackMetaPixelPurchase } from "../meta-pixel";
import styles from "./page.module.css";

const INTERVALO_EM_SEGUNDOS = 10;
const MAXIMO_DE_VERIFICACOES = 60; // cerca de 10 minutos

function lerNumero(chave: string) {
  try {
    return Number(window.sessionStorage.getItem(chave) ?? "0") || 0;
  } catch {
    return 0;
  }
}

function gravar(chave: string, valor: string, armazenamento: "session" | "local" = "session") {
  try {
    (armazenamento === "session" ? window.sessionStorage : window.localStorage).setItem(chave, valor);
  } catch {
    // Navegação privada ou armazenamento bloqueado: segue sem guardar.
  }
}

/**
 * Enquanto o pagamento está pendente (ex.: Pix gerado e ainda não pago), recarrega a
 * página de tempos em tempos. Quem decide se foi pago é sempre o servidor, que
 * consulta o Mercado Pago a cada carregamento.
 */
export function VerificarPagamento({ pedido }: { pedido: string }) {
  const chave = `vv-verificacoes-${pedido}`;
  const [segundos, setSegundos] = useState(INTERVALO_EM_SEGUNDOS);
  const [esgotado, setEsgotado] = useState(false);

  useEffect(() => {
    if (lerNumero(chave) >= MAXIMO_DE_VERIFICACOES) setEsgotado(true);
  }, [chave]);

  useEffect(() => {
    if (esgotado) return;
    if (segundos <= 0) {
      gravar(chave, String(lerNumero(chave) + 1));
      window.location.reload();
      return;
    }
    const espera = window.setTimeout(() => setSegundos((atual) => atual - 1), 1000);
    return () => window.clearTimeout(espera);
  }, [segundos, esgotado, chave]);

  return (
    <div className={styles.check} role="status">
      <span className={styles.checkText}>
        {esgotado ? (
          "Já pagou? Toque em “Verificar agora” para conferir de novo."
        ) : (
          <>
            <i className={styles.checkDot} aria-hidden="true" />
            Conferindo com o Mercado Pago{segundos > 0 ? ` em ${segundos}s` : "…"}
          </>
        )}
      </span>
      <button
        type="button"
        className={styles.checkButton}
        onClick={() => {
          gravar(chave, "0");
          window.location.reload();
        }}
      >
        Verificar agora
      </button>
    </div>
  );
}

/** Conta a venda no Meta Pixel uma única vez por pedido (só pagamentos reais e confirmados). */
export function RegistrarCompra({
  pedido,
  valor,
  descricao,
}: {
  pedido: string;
  valor: number;
  descricao: string;
}) {
  useEffect(() => {
    const chave = `vv-compra-registrada-${pedido}`;
    try {
      if (window.localStorage.getItem(chave)) return;
    } catch {
      // Sem armazenamento: o eventID ainda evita contagem dupla no Meta.
    }
    if (trackMetaPixelPurchase({ value: valor, contentName: descricao, orderId: pedido })) {
      gravar(chave, "1", "local");
    }
  }, [pedido, valor, descricao]);

  return null;
}
