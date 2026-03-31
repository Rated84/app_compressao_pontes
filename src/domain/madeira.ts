export interface MadeiraParams {
  classeResistencia: string;
  f_c0k: number; // resistência característica à compressão paralela às fibras [MPa]
  E_m: number; // módulo de elasticidade médio paralelo às fibras [MPa]
  kmod1: number; // depende da duração do carregamento
  kmod2: number; // depende da classe de umidade
  gamma_m?: number; // coeficiente parcial de segurança
}

export class Madeira {
  classeResistencia: string;
  f_c0k: number;
  E_m: number;
  kmod1: number;
  kmod2: number;
  gamma_m: number;

  constructor(params: MadeiraParams) {
    this.classeResistencia = params.classeResistencia;
    this.f_c0k = params.f_c0k;
    this.E_m = params.E_m;
    this.kmod1 = params.kmod1;
    this.kmod2 = params.kmod2;
    this.gamma_m = params.gamma_m ?? 1.4;
  }

  get kmod(): number {
    /** Coeficiente de modificação (kmod = kmod1 * kmod2). */
    return this.kmod1 * this.kmod2;
  }

  get E_0_05(): number {
    /** Módulo de elasticidade característico (NBR 7190: E0,05 = 0.8 * E_m). */
    return 0.8 * this.E_m;
  }

  get f_c0d(): number {
    /** Resistência de cálculo à compressão paralela às fibras. */
    return (this.kmod * this.f_c0k) / this.gamma_m;
  }

  resistenciaCalculo(): number {
    /** Alias para f_c0d (mantido para compatibilidade). */
    return this.f_c0d;
  }
}
