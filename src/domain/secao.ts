/**
 * Seção retangular composta por palitos colados (empilhados).
 * Baseado na documentação em src/docs/projetopontes (1).ts
 */

export interface SecaoRetangularCompostaParams {
  b_palito: number; // largura de um palito [mm]
  h_palito: number; // espessura (altura) de um palito [mm]
  n_palitos: number; // número de palitos colados (empilhados)
}

export class SecaoRetangularComposta {
  b_palito: number;
  h_palito: number;
  n_palitos: number;
  b: number; // largura total da seção [mm]
  h: number; // altura total da seção [mm]

  constructor(params: SecaoRetangularCompostaParams) {
    this.b_palito = params.b_palito;
    this.h_palito = params.h_palito;
    this.n_palitos = params.n_palitos;
    // Palitos empilhados na direção da altura
    this.b = this.b_palito;
    this.h = this.h_palito * this.n_palitos;
  }

  get area(): number {
    /** Área da seção composta [mm²]. */
    return this.b * this.h;
  }

  get Ix(): number {
    /** Inércia em relação ao eixo x (paralelo à face dos palitos) [mm⁴]. */
    return (this.b * Math.pow(this.h, 3)) / 12.0;
  }

  get Iy(): number {
    /** Inércia em relação ao eixo y (perpendicular à face dos palitos) [mm⁴]. */
    return (this.h * Math.pow(this.b, 3)) / 12.0;
  }

  get rx(): number {
    /** Raio de giração em x [mm]. */
    return Math.sqrt(this.Ix / this.area);
  }

  get ry(): number {
    /** Raio de giração em y [mm]. */
    return Math.sqrt(this.Iy / this.area);
  }
}
