import * as readline from 'readline';



interface MadeiraParams {
  classeResistencia: string;
  f_c0k: number;      // resistência característica à compressão || fibras [MPa]
  E_m: number;        // módulo de elasticidade médio paralelo às fibras [MPa]
  kmod1: number;      // depende da duração do carregamento
  kmod2: number;      // depende da classe de umidade
  gamma_m?: number;   // coeficiente parcial de segurança
}

class Madeira {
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
    this.gamma_m = params.gamma_m ?? 1.0;
  }

  get kmod(): number {
    return this.kmod1 * this.kmod2;
  }

  get E_0_05(): number {
    /** Módulo de elasticidade característico (NBR 7190: E0,05 = 0.8 * E_m). */
    return 0.8 * this.E_m;
  }

  get f_c0d(): number {
    /** Resistência de cálculo à compressão paralela às fibras. */
    return this.kmod * this.f_c0k / this.gamma_m;
  }
}

// =========================
// SEÇÃO RETANGULAR COMPOSTA
// =========================

interface SecaoRetangularCompostaParams {
  b_palito: number;   // largura de um palito [mm]
  h_palito: number;   // espessura (altura) de um palito [mm]
  n_palitos: number;  // número de palitos colados (empilhados)
}

class SecaoRetangularComposta {
  b_palito: number;
  h_palito: number;
  n_palitos: number;
  b: number;
  h: number;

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
    /** Inércia em relação ao eixo x (paralelo à face dos palitos). */
    return this.b * Math.pow(this.h, 3) / 12.0;
  }

  get Iy(): number {
    /** Inércia em relação ao eixo y (perpendicular à face dos palitos). */
    return this.h * Math.pow(this.b, 3) / 12.0;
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

// =========================
// 2. VERIFICAÇÃO À COMPRESSÃO
// =========================

interface BarraComprimidaParams {
  L: number;                    // comprimento da barra [mm]
  madeira: Madeira;
  secao: SecaoRetangularComposta;
  beta_c?: number;              // para MLC / peças lameladas NBR 7190-1 (2022)
}

class BarraComprimida {
  L: number;
  madeira: Madeira;
  secao: SecaoRetangularComposta;
  beta_c: number;
  Nd: number = 0.0;             // esforço normal de cálculo [N]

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
    /** Esbeltez relativa em x (A_rel,x). */
    const lam = this.lambda_x();
    const pi2 = Math.PI * Math.PI;
    return lam * Math.sqrt(this.madeira.f_c0k / (pi2 * this.madeira.E_0_05));
  }

  lambda_rel_y(): number {
    /** Esbeltez relativa em y (A_rel,y). */
    const lam = this.lambda_y();
    const pi2 = Math.PI * Math.PI;
    return lam * Math.sqrt(this.madeira.f_c0k / (pi2 * this.madeira.E_0_05));
  }

  kc_x(): number {
    /** Fator de redução de resistência à compressão em x (aprox. NBR 7190, exemplo). */
    const lam_relx = this.lambda_rel_x();
    const kx = 0.5 * (1.0 + this.beta_c * (lam_relx - 0.3) + lam_relx * lam_relx);
    const kcx = 1.0 / (kx + Math.sqrt(kx * kx - lam_relx * lam_relx));
    return kcx;
  }

  kc_y(): number {
    /** Fator de redução de resistência à compressão em y. */
    const lam_rely = this.lambda_rel_y();
    const ky = 0.5 * (1.0 + this.beta_c * (lam_rely - 0.3) + lam_rely * lam_rely);
    const kcy = 1.0 / (ky + Math.sqrt(ky * ky - lam_rely * lam_rely));
    return kcy;
  }

  sigma_Nd(): number {
    /** Tensão de compressão média de cálculo (σ_Nd). */
    return this.Nd / this.secao.area;
  }

  verificaEstabilidade(): boolean {
    /** Verifica ELU de compressão com instabilidade (NBR 7190). */
    const sigma = this.sigma_Nd();
    const kcX = this.kc_x();
    const kcY = this.kc_y();
    const fcd = this.madeira.f_c0d;

    const ratio_x = sigma / (kcX * fcd);
    const ratio_y = sigma / (kcY * fcd);

    console.log(`Tensão normal: σ_Nd = ${sigma.toFixed(2)} MPa`);
    console.log(`Coef. redutores de resistência: kc_x = ${kcX.toFixed(2)}, kc_y = ${kcY.toFixed(2)}`);
    console.log(`Verificação 1 da NBR 7490-1 - x (<=1,0): σ_Nd/(kc_x*fcd) = ${ratio_x.toFixed(2)}`);
    console.log(`Verificação 2 da NBR 7490-1 - y (<=1,0): σ_Nd/(kc_y*fcd) = ${ratio_y.toFixed(2)}`);

    return Math.max(ratio_x, ratio_y) < 1.0;
  }
}

// =========================
// UTILITÁRIOS
// =========================

function question(rl: readline.Interface, prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => resolve(answer));
  });
}

async function exemploDiagonalTresPalitos(rl: readline.Interface): Promise<void> {
  const h_palito = 1.94;  // mm
  const b_palito = 8.58;  // mm

  const nPalitosStr = await question(rl, 'Número de palitos (n_palitos): ');
  const n_palitos = parseInt(nPalitosStr, 10);

  const madeira = new Madeira({
    classeResistencia: 'C35',
    f_c0k: 25.0,
    E_m: 13000.0,
    kmod1: 1.10,
    kmod2: 0.90,
    gamma_m: 1.0
  });

  const secao = new SecaoRetangularComposta({
    b_palito,
    h_palito,
    n_palitos
  });

  const LDiagCmStr = await question(rl, 'Comprimento da barra (cm): ');
  const L_diag_cm = parseFloat(LDiagCmStr);
  const L_diag_mm = L_diag_cm * 10.0;

  const barra = new BarraComprimida({
    L: L_diag_mm,
    madeira,
    secao,
    beta_c: 0.1
  });

  const NkgfStr = await question(rl, 'Carga de compressão na barra (kgf): ');
  const N_kgf = parseFloat(NkgfStr);
  barra.Nd = N_kgf * 9.81;

  console.log('\n=== DADOS DA SEÇÃO ===');
  console.log(`Área de seção: A = ${secao.area.toFixed(2)} mm²`);
  console.log(`Inércias em x e y: Ix = ${secao.Ix.toFixed(2)} mm^4, Iy = ${secao.Iy.toFixed(2)} mm^4`);
  console.log(`Raios de giração em x e y: rx = ${secao.rx.toFixed(2)} mm, ry = ${secao.ry.toFixed(2)} mm`);

  console.log('\n=== ESBELTEZ ===');
  console.log(`Esbeltez em x: λx = ${barra.lambda_x().toFixed(2)}`);
  console.log(`Esbeltez em y: λy = ${barra.lambda_y().toFixed(2)}`);
  console.log(`Esbeltez relativa em x: λrel,x = ${barra.lambda_rel_x().toFixed(2)}`);
  console.log(`Esbeltez relativa em y: λrel,y = ${barra.lambda_rel_y().toFixed(2)}`);

  console.log('\n=== VERIFICAÇÃO DE ESTABILIDADE ===');
  const atende = barra.verificaEstabilidade();
  if (atende) {
    console.log('A peça atende ao ELU!');
  } else {
    console.log('Redimensione a peça!');
  }
}

async function main(): Promise<void> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  while (true) {
    const ctrlStr = await question(rl, 'Deseja realizar o cálculo da aste: \n 1.Calcular \n 2.Sair\n');
    const ctrl = parseInt(ctrlStr, 10);

    if (ctrl === 1) {
      await exemploDiagonalTresPalitos(rl);
    } else if (ctrl === 2) {
      break;
    } else {
      console.log('Opção inválida! Escolha 1 ou 2.');
    }
  }

  rl.close();
}

main().catch(console.error);
