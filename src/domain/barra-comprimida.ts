/**
 * Verificação de estabilidade de barra comprimida conforme NBR 7190.
 * Baseado na documentação em src/docs/projetopontes (1).ts
 */

import { Madeira } from "./madeira";
import { SecaoRetangularComposta } from "./secao";

export interface BarraComprimidaParams {
  L: number; // comprimento da barra [mm]
  madeira: Madeira;
  secao: SecaoRetangularComposta;
  beta_c?: number; // para MLC / peças lameladas NBR 7190-1 (2022)
}

export class BarraComprimida {
  L: number;
  madeira: Madeira;
  secao: SecaoRetangularComposta;
  beta_c: number;
  Nd: number = 0.0; // esforço normal de cálculo [N]

  constructor(params: BarraComprimidaParams) {
    this.L = params.L;
    this.madeira = params.madeira;
    this.secao = params.secao;
    this.beta_c = params.beta_c ?? 0.1;
  }

  lambda_x(): number {
    /** Índice de esbeltez em x. */
    return this.L / this.secao.rx;
  }

  lambda_y(): number {
    /** Índice de esbeltez em y. */
    return this.L / this.secao.ry;
  }

  lambda_rel_x(): number {
    /** Esbeltez relativa em x (λ_rel,x). */
    const lam = this.lambda_x();
    const pi2 = Math.PI * Math.PI;
    return lam * Math.sqrt(this.madeira.f_c0k / (pi2 * this.madeira.E_0_05));
  }

  lambda_rel_y(): number {
    /** Esbeltez relativa em y (λ_rel,y). */
    const lam = this.lambda_y();
    const pi2 = Math.PI * Math.PI;
    return lam * Math.sqrt(this.madeira.f_c0k / (pi2 * this.madeira.E_0_05));
  }

  kc_x(): number {
    /** Fator de redução de resistência à compressão em x (NBR 7190). */
    const lam_relx = this.lambda_rel_x();
    const kx =
      0.5 *
      (1.0 + this.beta_c * (lam_relx - 0.3) + lam_relx * lam_relx);
    const kcx = 1.0 / (kx + Math.sqrt(kx * kx - lam_relx * lam_relx));
    return kcx;
  }

  kc_y(): number {
    /** Fator de redução de resistência à compressão em y (NBR 7190). */
    const lam_rely = this.lambda_rel_y();
    const ky =
      0.5 *
      (1.0 + this.beta_c * (lam_rely - 0.3) + lam_rely * lam_rely);
    const kcy = 1.0 / (ky + Math.sqrt(ky * ky - lam_rely * lam_rely));
    return kcy;
  }

  sigma_Nd(): number {
    /** Tensão de compressão média de cálculo (σ_Nd) [MPa]. */
    // Converte de N para MPa (1 MPa = 1 N/mm²)
    return this.Nd / this.secao.area;
  }

  verificaEstabilidade(): {
    atende: boolean;
    ratio_x: number;
    ratio_y: number;
    tensao: number;
    resistencia_efetiva_x: number;
    resistencia_efetiva_y: number;
  } {
    /**
     * Verifica ELU de compressão com instabilidade (NBR 7190).
     * Retorna informações detalhadas sobre a verificação.
     */
    const sigma = this.sigma_Nd();
    const kcX = this.kc_x();
    const kcY = this.kc_y();
    const fcd = this.madeira.f_c0d;

    const resistencia_efetiva_x = kcX * fcd;
    const resistencia_efetiva_y = kcY * fcd;

    const ratio_x = sigma / resistencia_efetiva_x;
    const ratio_y = sigma / resistencia_efetiva_y;

    // A verificação deve atender em ambas as direções
    const atende = Math.max(ratio_x, ratio_y) <= 1.0;

    return {
      atende,
      ratio_x,
      ratio_y,
      tensao: sigma,
      resistencia_efetiva_x,
      resistencia_efetiva_y,
    };
  }
}
