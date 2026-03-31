import { Madeira } from "./madeira";
import { SecaoRetangularComposta } from "./secao";
import { BarraComprimida } from "./barra-comprimida";

export interface DiagonalTresPalitosParams {
  madeira: Madeira;
  area: number; // área da seção [cm²] - usado apenas se não fornecer dimensões dos palitos
  esforco: number; // esforço aplicado [kN]
  // Parâmetros opcionais para verificação completa de estabilidade
  b_palito?: number; // largura de um palito [mm]
  h_palito?: number; // espessura de um palito [mm]
  n_palitos?: number; // número de palitos
  L?: number; // comprimento da barra [mm]
  beta_c?: number; // coeficiente para cálculo de kc (padrão: 0.1)
}

export interface DiagonalResultado {
  resistencia: number; // resistência de cálculo [MPa]
  tensao: number; // tensão aplicada [MPa]
  atende: boolean;
  // Informações geométricas da seção (quando verificação completa é feita)
  dadosSecao?: {
    area: number; // mm²
    Ix: number; // mm⁴
    Iy: number; // mm⁴
    rx: number; // mm
    ry: number; // mm
  };
  // Informações adicionais quando verificação completa é feita
  verificacaoCompleta?: {
    esbeltez_x: number;
    esbeltez_y: number;
    esbeltez_rel_x: number;
    esbeltez_rel_y: number;
    kc_x: number;
    kc_y: number;
    resistencia_efetiva_x: number; // kc_x * f_c0d [MPa]
    resistencia_efetiva_y: number; // kc_y * f_c0d [MPa]
    ratio_x: number;
    ratio_y: number;
  };
}

/**
 * Calcula a verificação de uma diagonal de três palitos.
 * Se fornecer dimensões dos palitos e comprimento, faz verificação completa
 * de estabilidade conforme NBR 7190 (considerando flambagem).
 * Caso contrário, faz verificação simplificada (apenas tensão vs resistência).
 */
export function calcularDiagonalTresPalitos(
  params: DiagonalTresPalitosParams,
): DiagonalResultado {
  const { madeira, esforco, b_palito, h_palito, n_palitos, L, beta_c } = params;

  // Se tiver todos os parâmetros necessários, faz verificação completa
  if (
    b_palito !== undefined &&
    h_palito !== undefined &&
    n_palitos !== undefined &&
    L !== undefined
  ) {
    // Cria a seção composta
    const secao = new SecaoRetangularComposta({
      b_palito,
      h_palito,
      n_palitos,
    });

    // Cria a barra comprimida
    const barra = new BarraComprimida({
      L,
      madeira,
      secao,
      beta_c,
    });

    // Converte esforço de kN para N
    barra.Nd = esforco * 1000;

    // Faz a verificação de estabilidade
    const verificacao = barra.verificaEstabilidade();

    return {
      resistencia: Math.min(
        verificacao.resistencia_efetiva_x,
        verificacao.resistencia_efetiva_y
      ),
      tensao: verificacao.tensao,
      atende: verificacao.atende,
      dadosSecao: {
        area: secao.area,
        Ix: secao.Ix,
        Iy: secao.Iy,
        rx: secao.rx,
        ry: secao.ry,
      },
      verificacaoCompleta: {
        esbeltez_x: barra.lambda_x(),
        esbeltez_y: barra.lambda_y(),
        esbeltez_rel_x: barra.lambda_rel_x(),
        esbeltez_rel_y: barra.lambda_rel_y(),
        kc_x: barra.kc_x(),
        kc_y: barra.kc_y(),
        resistencia_efetiva_x: verificacao.resistencia_efetiva_x,
        resistencia_efetiva_y: verificacao.resistencia_efetiva_y,
        ratio_x: verificacao.ratio_x,
        ratio_y: verificacao.ratio_y,
      },
    };
  }

  // Verificação simplificada (sem considerar flambagem)
  // Converte área de cm² para mm² e esforço de kN para N
  // IMPORTANTE: 1 cm² = 100 mm², 1 kN = 1000 N
  const area_mm2 = params.area * 100; // cm² -> mm² (ex: 8.5 cm² = 850 mm²)
  const esforco_N = esforco * 1000; // kN -> N (ex: 5.0 kN = 5000 N)
  // Tensão em MPa = N/mm² (ex: 5000 N / 850 mm² = 5.88 MPa)
  const tensao_MPa = esforco_N / area_mm2;

  const resistencia = madeira.resistenciaCalculo();

  return {
    resistencia,
    tensao: tensao_MPa,
    atende: tensao_MPa <= resistencia,
  };
}
