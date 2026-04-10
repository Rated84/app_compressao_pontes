import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";
import { Image } from 'expo-image';
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useState } from "react";
import {
  ActivityIndicator,
  ImageBackground,
  InteractionManager,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import LogoPontes from '../assets/images/3.png';
import { calcularDiagonalTresPalitos } from "../src/domain/calculos";
import { Madeira } from "../src/domain/madeira";
import { SecaoRetangularComposta } from "../src/domain/secao";
import "./global.css";

const H_PALITO_MM = 1.94;
const B_PALITO_MM = 8.58;
const REFERENCIAS_FIXAS = {
  classeResistencia: "C35",
  f_c0k: 25,
  E_m: 13000,
  kmod1: 1.1,
  kmod2: 0.9,
  gamma_m: 1.0,
  beta_c: 0.1,
  limiteRatio: 1.0,
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function pdfErrorMessage(e: unknown): string {
  if (e instanceof Error && e.message) return e.message;
  return String(e);
}

const APP_ICON_MODULE = require("../assets/images/3.png");
const PDF_LOGO_SIZE = 72;

/** Bloco com ícone do app + título para o cabeçalho do PDF (imagem em base64). */
async function getPdfBrandingBlockHtml(): Promise<string> {
  let dataUri = "";
  try {
    const [asset] = await Asset.loadAsync(APP_ICON_MODULE);

    const candidateUris = [asset?.localUri, asset?.uri].filter(
      (value): value is string => typeof value === "string" && value.length > 0,
    );

    for (const uri of candidateUris) {
      try {
        const b64 = await FileSystem.readAsStringAsync(uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        if (b64) {
          dataUri = `data:image/png;base64,${b64}`;
          break;
        }
      } catch {
        // Tenta próxima URI (importante para APK release no Android).
      }
    }
  } catch {
    /* PDF segue só com o texto */
  }
  const img =
    dataUri !== ""
      ? `<img src="${dataUri}" width="${PDF_LOGO_SIZE}" height="${PDF_LOGO_SIZE}" alt="" />`
      : "";
  return `<div class="pdf-branding">${img}<span class="pdf-branding-text">Competição de Pontes com Palitos de Picolé</span></div>`;
}

export default function App() {
  const [identificacaoSecao, setIdentificacaoSecao] = useState("");
  const [nPalitos, setNPalitos] = useState("");
  const [comprimentoCm, setComprimentoCm] = useState("");
  const [cargaKgf, setCargaKgf] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [mostrarResultado, setMostrarResultado] = useState(false);
  const [gerandoPdf, setGerandoPdf] = useState(false);

  const [resultado, setResultado] = useState<{
    resistencia: number;
    tensao: number;
    atende: boolean;
    dadosSecao?: {
      area: number;
      Ix: number;
      Iy: number;
      rx: number;
      ry: number;
    };
    verificacaoCompleta?: {
      esbeltez_x: number;
      esbeltez_y: number;
      esbeltez_rel_x: number;
      esbeltez_rel_y: number;
      kc_x: number;
      kc_y: number;
      resistencia_efetiva_x: number;
      resistencia_efetiva_y: number;
      ratio_x: number;
      ratio_y: number;
    };
  } | null>(null);

  function calcular() {
    setErro(null);

    const n = Number(nPalitos);
    const Lcm = Number(comprimentoCm);
    const carga = Number(cargaKgf);

    if (!Number.isFinite(n) || n <= 0) {
      setErro("Informe um número de palitos (n_palitos) válido.");
      return;
    }
    if (!Number.isFinite(Lcm) || Lcm <= 0) {
      setErro("Informe um comprimento da barra (cm) válido.");
      return;
    }
    if (!Number.isFinite(carga) || carga <= 0) {
      setErro("Informe uma carga de compressão na barra (kgf) válida.");
      return;
    }

    // 1️⃣ cria o material (como na documentação)
    const madeira = new Madeira({
      classeResistencia: REFERENCIAS_FIXAS.classeResistencia,
      f_c0k: REFERENCIAS_FIXAS.f_c0k,
      E_m: REFERENCIAS_FIXAS.E_m,
      kmod1: REFERENCIAS_FIXAS.kmod1,
      kmod2: REFERENCIAS_FIXAS.kmod2,
      gamma_m: REFERENCIAS_FIXAS.gamma_m,
    });

    // 2️⃣ parâmetros geométricos e de esforço conforme o script da doc
    const n_palitos = n;
    const L_mm = Lcm * 10; // cm -> mm
    const esforco_kN = (carga * 9.81) / 1000; // kgf -> kN

    const res = calcularDiagonalTresPalitos({
      madeira,
      // área não é usada quando os dados da seção são fornecidos
      area: 0,
      esforco: esforco_kN,
      b_palito: B_PALITO_MM,
      h_palito: H_PALITO_MM,
      n_palitos,
      L: L_mm,
      beta_c: REFERENCIAS_FIXAS.beta_c,
    });

    setResultado(res);
    setMostrarResultado(true);
  }

  async function gerarPdfResultados() {
    if (!resultado || gerandoPdf) return;

    setErro(null);
    setGerandoPdf(true);

    // No Android, iniciar share/print com Modal aberto frequentemente falha (parece que "não fez nada").
    // Fechamos primeiro e aguardamos as animações antes de continuar.
    if (Platform.OS === "android") {
      setMostrarResultado(false);
      await new Promise<void>((resolve) => setTimeout(resolve, 350));
    }

    const resistenciaEfetiva = resultado.verificacaoCompleta
      ? Math.min(
          resultado.verificacaoCompleta.resistencia_efetiva_x,
          resultado.verificacaoCompleta.resistencia_efetiva_y,
        )
      : resultado.resistencia;

    const secId = escapeHtml(identificacaoSecao.trim() || "-");
    const nPalStr = escapeHtml(nPalitos);
    const LcmStr = escapeHtml(comprimentoCm);
    const cargaStr = escapeHtml(cargaKgf);

    const pdfBranding = await getPdfBrandingBlockHtml();

    const html = `
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            body { font-family: Arial, sans-serif; color: #18181b; padding: 24px; }
            .pdf-branding { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; padding-bottom: 14px; border-bottom: 1px solid #e4e4e7; flex-wrap: wrap; }
            .pdf-branding img { display: block; border-radius: 10px; flex-shrink: 0; }
            .pdf-branding-text { font-size: 15px; font-weight: 600; color: #047857; line-height: 1.35; max-width: 100%; }
            h1 { color: #047857; font-size: 22px; margin-bottom: 6px; }
            h2 { color: #3f3f46; font-size: 15px; margin-top: 18px; margin-bottom: 8px; }
            p { margin: 5px 0; font-size: 12px; }
            .ok { color: #047857; font-weight: bold; }
            .nok { color: #b91c1c; font-weight: bold; }
          </style>
        </head>
        <body>
          ${pdfBranding}
          <h1>Relatorio de Dimensionamento - Diagonal de Palitos</h1>
          <p><strong>Status:</strong> <span class="${resultado.atende ? "ok" : "nok"}">${
            resultado.atende ? "Atende ao ELU" : "Nao atende ao ELU"
          }</span></p>

          <h2>Entradas</h2>
          <p>Nome da secao / identificacao da secao: ${secId}</p>
          <p>Numero de palitos: ${nPalStr}</p>
          <p>Comprimento da barra: ${LcmStr} cm</p>
          <p>Carga de compressao: ${cargaStr} kgf</p>

          <h2>Resultados</h2>
          <p>Tensao de calculo (sigma_d): ${resultado.tensao.toFixed(2)} MPa</p>
          <p>Resistencia efetiva: ${resistenciaEfetiva.toFixed(2)} MPa</p>
          ${
            resultado.verificacaoCompleta
              ? `
                <p>Esbeltez: lambda_x = ${resultado.verificacaoCompleta.esbeltez_x.toFixed(2)} | lambda_y = ${resultado.verificacaoCompleta.esbeltez_y.toFixed(2)}</p>
                <p>Fatores de reducao: kc_x = ${resultado.verificacaoCompleta.kc_x.toFixed(2)} | kc_y = ${resultado.verificacaoCompleta.kc_y.toFixed(2)}</p>
                <p>Relacao em x (<= ${REFERENCIAS_FIXAS.limiteRatio.toFixed(1)}): ${resultado.verificacaoCompleta.ratio_x.toFixed(2)}</p>
                <p>Relacao em y (<= ${REFERENCIAS_FIXAS.limiteRatio.toFixed(1)}): ${resultado.verificacaoCompleta.ratio_y.toFixed(2)}</p>
              `
              : ""
          }

          <h2>Valores de referencia fixos (nao editaveis)</h2>
          <p>Classe da madeira: ${REFERENCIAS_FIXAS.classeResistencia}</p>
          <p>f_c0k: ${REFERENCIAS_FIXAS.f_c0k.toFixed(2)} MPa</p>
          <p>E_m: ${REFERENCIAS_FIXAS.E_m.toFixed(2)} MPa</p>
          <p>kmod1: ${REFERENCIAS_FIXAS.kmod1.toFixed(2)}</p>
          <p>kmod2: ${REFERENCIAS_FIXAS.kmod2.toFixed(2)}</p>
          <p>gamma_m: ${REFERENCIAS_FIXAS.gamma_m.toFixed(2)}</p>
          <p>beta_c: ${REFERENCIAS_FIXAS.beta_c.toFixed(2)}</p>
          <p>Criterio de verificacao: ratio <= ${REFERENCIAS_FIXAS.limiteRatio.toFixed(1)}</p>
        </body>
      </html>
    `;

    try {
      const { uri } = await Print.printToFileAsync({
        html,
        // Android-only; mantém renderização consistente.
        textZoom: 100,
      });

      const sharingOk = await Sharing.isAvailableAsync();
      if (!sharingOk) {
        // Fallback: abre o diálogo nativo de impressão (permite salvar como PDF em muitos Androids).
        await Print.printAsync({ uri });
        return;
      }

      // No Android, abrir o sheet de compartilhamento dentro do Modal costuma falhar;
      // adiamos até depois das animações de layout.
      await new Promise<void>((resolve) => {
        InteractionManager.runAfterInteractions(() => {
          const delayMs = Platform.OS === "android" ? 400 : 0;
          setTimeout(resolve, delayMs);
        });
      });

      try {
        await Sharing.shareAsync(
          uri,
          Platform.OS === "ios"
            ? {
                mimeType: "application/pdf",
                dialogTitle: "Compartilhar resultados",
                UTI: "com.adobe.pdf",
              }
            : {
                mimeType: "application/pdf",
                dialogTitle: "Compartilhar resultados",
              },
        );
      } catch (shareErr) {
        // Último fallback: se o compartilhamento falhar, tenta abrir o diálogo nativo de impressão.
        try {
          await Print.printAsync({ uri });
        } catch {
          throw shareErr;
        }
      }
    } catch (e) {
      setErro(`Não foi possível gerar ou compartilhar o PDF: ${pdfErrorMessage(e)}`);
      // Se tivemos erro e fechamos o modal no Android, reabre para o usuário ver a mensagem.
      if (Platform.OS === "android") setMostrarResultado(true);
    } finally {
      setGerandoPdf(false);
    }
  }

  async function salvarOuImprimirPdfResultados() {
    if (!resultado || gerandoPdf) return;

    setErro(null);
    setGerandoPdf(true);

    // No Android, iniciar print com Modal aberto frequentemente falha.
    setMostrarResultado(false);
    await new Promise<void>((resolve) => setTimeout(resolve, 350));

    const resistenciaEfetiva = resultado.verificacaoCompleta
      ? Math.min(
          resultado.verificacaoCompleta.resistencia_efetiva_x,
          resultado.verificacaoCompleta.resistencia_efetiva_y,
        )
      : resultado.resistencia;

    const secId = escapeHtml(identificacaoSecao.trim() || "-");
    const nPalStr = escapeHtml(nPalitos);
    const LcmStr = escapeHtml(comprimentoCm);
    const cargaStr = escapeHtml(cargaKgf);

    const pdfBranding = await getPdfBrandingBlockHtml();

    const html = `
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            body { font-family: Arial, sans-serif; color: #18181b; padding: 24px; }
            .pdf-branding { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; padding-bottom: 14px; border-bottom: 1px solid #e4e4e7; flex-wrap: wrap; }
            .pdf-branding img { display: block; border-radius: 10px; flex-shrink: 0; }
            .pdf-branding-text { font-size: 15px; font-weight: 600; color: #047857; line-height: 1.35; max-width: 100%; }
            h1 { color: #047857; font-size: 22px; margin-bottom: 6px; }
            h2 { color: #3f3f46; font-size: 15px; margin-top: 18px; margin-bottom: 8px; }
            p { margin: 5px 0; font-size: 12px; }
            .ok { color: #047857; font-weight: bold; }
            .nok { color: #b91c1c; font-weight: bold; }
          </style>
        </head>
        <body>
          ${pdfBranding}
          <h1>Relatorio de Dimensionamento - Diagonal de Palitos</h1>
          <p><strong>Status:</strong> <span class="${resultado.atende ? "ok" : "nok"}">${
            resultado.atende ? "Atende ao ELU" : "Nao atende ao ELU"
          }</span></p>

          <h2>Entradas</h2>
          <p>Nome da secao / identificacao da secao: ${secId}</p>
          <p>Numero de palitos: ${nPalStr}</p>
          <p>Comprimento da barra: ${LcmStr} cm</p>
          <p>Carga de compressao: ${cargaStr} kgf</p>

          <h2>Resultados</h2>
          <p>Tensao de calculo (sigma_d): ${resultado.tensao.toFixed(2)} MPa</p>
          <p>Resistencia efetiva: ${resistenciaEfetiva.toFixed(2)} MPa</p>
          ${
            resultado.verificacaoCompleta
              ? `
                <p>Esbeltez: lambda_x = ${resultado.verificacaoCompleta.esbeltez_x.toFixed(2)} | lambda_y = ${resultado.verificacaoCompleta.esbeltez_y.toFixed(2)}</p>
                <p>Fatores de reducao: kc_x = ${resultado.verificacaoCompleta.kc_x.toFixed(2)} | kc_y = ${resultado.verificacaoCompleta.kc_y.toFixed(2)}</p>
                <p>Relacao em x (<= ${REFERENCIAS_FIXAS.limiteRatio.toFixed(1)}): ${resultado.verificacaoCompleta.ratio_x.toFixed(2)}</p>
                <p>Relacao em y (<= ${REFERENCIAS_FIXAS.limiteRatio.toFixed(1)}): ${resultado.verificacaoCompleta.ratio_y.toFixed(2)}</p>
              `
              : ""
          }

          <h2>Valores de referencia fixos (nao editaveis)</h2>
          <p>Classe da madeira: ${REFERENCIAS_FIXAS.classeResistencia}</p>
          <p>f_c0k: ${REFERENCIAS_FIXAS.f_c0k.toFixed(2)} MPa</p>
          <p>E_m: ${REFERENCIAS_FIXAS.E_m.toFixed(2)} MPa</p>
          <p>kmod1: ${REFERENCIAS_FIXAS.kmod1.toFixed(2)}</p>
          <p>kmod2: ${REFERENCIAS_FIXAS.kmod2.toFixed(2)}</p>
          <p>gamma_m: ${REFERENCIAS_FIXAS.gamma_m.toFixed(2)}</p>
          <p>beta_c: ${REFERENCIAS_FIXAS.beta_c.toFixed(2)}</p>
          <p>Criterio de verificacao: ratio <= ${REFERENCIAS_FIXAS.limiteRatio.toFixed(1)}</p>
        </body>
      </html>
    `;

    try {
      const { uri } = await Print.printToFileAsync({ html, textZoom: 100 });
      await Print.printAsync({ uri });
    } catch (e) {
      setErro(`Não foi possível gerar ou salvar o PDF: ${pdfErrorMessage(e)}`);
      setMostrarResultado(true);
    } finally {
      setGerandoPdf(false);
    }
  }

  // Para exibir os mesmos dados da seção que o script,
  // recriamos a seção a partir dos mesmos parâmetros.
  const secao =
    resultado && nPalitos
      ? new SecaoRetangularComposta({
          b_palito: B_PALITO_MM,
          h_palito: H_PALITO_MM,
          n_palitos: Number(nPalitos),
        })
      : null;

  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ImageBackground
        source={require("../assets/images/bg.png")}
        resizeMode="cover"
        style={{ flex: 1 }}
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="grow px-4 py-6 pb-10"
          keyboardShouldPersistTaps="handled"
        >
        <View className="w-full max-w-xl self-center mt-5">
          <View className="bg-white rounded-3xl px-5 py-6 shadow-sm border border-zinc-100">
            {/* Cabeçalho */}
            <View className="mb-5">
              <View className="flex-row justify-between">
                <View>
                  <Text className="text-xs font-semibold tracking-[0.2em] text-emerald-600 mb-1 uppercase">
                    Dimensionamento
                  </Text>
                  <Text className="text-[18px] font-semibold text-zinc-900">
                  Diagonal de palitos em madeira
                                </Text>
                </View>
                <Image source={LogoPontes} contentFit="contain" style={{ width: 50, height: 50}} />
              </View>
              
              <Text className="text-sm text-zinc-500 mt-2">
                Preencha os dados da aste comprimida para verificar a
                estabilidade segundo a NBR 7190.
              </Text>
            </View>

            {/* Inputs */}
            <View className="gap-4">
              {/* Nome da seção / identificação da seção */}
              <View>
                <Text className="text-xs font-medium text-zinc-500 mb-1">
                  Nome da seção / Identificação da seção
                </Text>
                <TextInput
                  value={identificacaoSecao}
                  onChangeText={setIdentificacaoSecao}
                  placeholder="Ex: a1, b1, zN"
                  placeholderTextColor="#a1a1aa"
                  autoCapitalize="none"
                  className="border border-zinc-300 rounded-2xl px-4 py-3 bg-zinc-50 text-zinc-900"
                />
                <Text className="text-[11px] text-zinc-400 mt-1">
                  Identificação da seção no seu modelo estrutural.
                </Text>
              </View>

              {/* Número de palitos */}
              <View>
                <Text className="text-xs font-medium text-zinc-500 mb-1">
                  Número de palitos
                </Text>
                <TextInput
                  keyboardType="numeric"
                  value={nPalitos}
                  onChangeText={setNPalitos}
                  placeholder="Ex: 6"
                  placeholderTextColor="#a1a1aa"
                  className="border border-zinc-300 rounded-2xl px-4 py-3 bg-zinc-50 text-zinc-900"
                />
                <Text className="text-[11px] text-zinc-400 mt-1">
                  Quantidade de palitos de madeira que formam a diagonal.
                </Text>
              </View>

              {/* Comprimento da barra */}
              <View>
                <Text className="text-xs font-medium text-zinc-500 mb-1">
                  Comprimento da barra (cm)
                </Text>
                <TextInput
                  keyboardType="numeric"
                  value={comprimentoCm}
                  onChangeText={setComprimentoCm}
                  placeholder="Ex: 14.1"
                  placeholderTextColor="#a1a1aa"
                  className="border border-zinc-300 rounded-2xl px-4 py-3 bg-zinc-50 text-zinc-900"
                />
                <Text className="text-[11px] text-zinc-400 mt-1">
                  Distância entre os apoios da diagonal, medida em centímetros.
                </Text>
              </View>

              {/* Carga de compressão */}
              <View>
                <Text className="text-xs font-medium text-zinc-500 mb-1">
                  Carga de compressão na barra (kgf)
                </Text>
                <TextInput
                  keyboardType="numeric"
                  value={cargaKgf}
                  onChangeText={setCargaKgf}
                  placeholder="Ex: 100.1"
                  placeholderTextColor="#a1a1aa"
                  className="border border-zinc-300 rounded-2xl px-4 py-3 bg-zinc-50 text-zinc-900"
                />
                <Text className="text-[11px] text-zinc-400 mt-1">
                  Esforço axial de cálculo atuando na diagonal, em
                  quilograma-força.
                </Text>
              </View>
            </View>

            {/* Mensagem de erro */}
            {erro && (
              <Text className="text-red-600 mt-3 text-xs bg-red-50 px-3 py-2 rounded-2xl">
                {erro}
              </Text>
            )}

            {/* Botão Calcular */}
            <Pressable
              onPress={calcular}
              className="mt-5 bg-emerald-600 py-3.5 rounded-2xl items-center active:opacity-80"
            >
              <Text className="text-white font-semibold text-base">
                Calcular estabilidade
              </Text>
            </Pressable>

            <View className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-3">
              <Text className="text-xs font-semibold text-zinc-600 mb-1">
                Valores de referencia fixos (nao editaveis)
              </Text>
              <Text className="text-zinc-700 text-sm">
                Madeira {REFERENCIAS_FIXAS.classeResistencia}: f_c0k = {REFERENCIAS_FIXAS.f_c0k.toFixed(2)} MPa, E_m = {REFERENCIAS_FIXAS.E_m.toFixed(2)} MPa
              </Text>
              <Text className="text-zinc-700 text-sm">
                kmod1 = {REFERENCIAS_FIXAS.kmod1.toFixed(2)}, kmod2 = {REFERENCIAS_FIXAS.kmod2.toFixed(2)}, gamma_m = {REFERENCIAS_FIXAS.gamma_m.toFixed(2)}, beta_c = {REFERENCIAS_FIXAS.beta_c.toFixed(2)}
              </Text>
              <Text className="text-zinc-700 text-sm">
                Criterio de verificacao: ratio em x/y {"<="} {REFERENCIAS_FIXAS.limiteRatio.toFixed(1)}
              </Text>
            </View>
          </View>
        </View>
        <View className="bg-gray-500/30 w-[230px] self-center items-center p-1">
          <Text>Desenvolvido por:</Text>
          <Text>Dr. prof. Matheus Fernandes</Text>
          <Text>Zirlangio Filho</Text>
          <Text>Thiago Geovane</Text>
        </View>
        </ScrollView>
      </ImageBackground>

      {/* Modal de resultados */}
      <Modal
        visible={mostrarResultado && !!resultado}
        animationType="slide"
        transparent
        onRequestClose={() => setMostrarResultado(false)}
      >
        <View className="flex-1 bg-black/50 justify-center px-4">
          <View className="flex-1 max-h-[85%] w-full max-w-xl self-center rounded-3xl bg-white overflow-hidden">
            <View className="px-5 pt-4 pb-3 border-b border-zinc-200 flex-row items-center justify-between">
              <Text className="text-sm font-semibold text-zinc-800 uppercase tracking-[0.18em]">
                Resultado
              </Text>
              <Pressable
                onPress={() => setMostrarResultado(false)}
                className="px-3 py-1 rounded-full bg-zinc-100 active:opacity-80"
              >
                <Text className="text-xs font-medium text-zinc-600">Fechar</Text>
              </Pressable>
            </View>

            {resultado && (
              <ScrollView
                className="flex-1"
                contentContainerClassName="px-5 py-4 pb-8 gap-4"
              >
                {/* Badge de status + resumo rápido */}
                <View className="space-y-3">
                  <Text className="text-sm text-zinc-600">
                    Seção:{" "}
                    <Text className="font-semibold">
                      {identificacaoSecao || "-"}
                    </Text>
                  </Text>
                  <View className="flex-row items-center justify-between">
                    <View
                      className={`px-3 py-1 rounded-full ${
                        resultado.atende ? "bg-emerald-50" : "bg-red-50"
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          resultado.atende ? "text-emerald-700" : "text-red-700"
                        }`}
                      >
                        {resultado.atende ? "Atende ao ELU" : "Não atende ao ELU"}
                      </Text>
                    </View>
                    <View className="flex-row gap-2">
                      <View className="bg-zinc-50 rounded-2xl px-3 py-2">
                        <Text className="text-[11px] text-zinc-500">
                          Tensão de cálculo
                        </Text>
                        <Text className="text-lg font-semibold text-zinc-900">
                          {resultado.tensao.toFixed(2)}{" "}
                          <Text className="text-xs font-normal text-zinc-500">
                            MPa
                          </Text>
                        </Text>
                      </View>
                      <View className="bg-zinc-50 rounded-2xl px-3 py-2">
                        <Text className="text-[11px] text-zinc-500">
                          Resistência efetiva
                        </Text>
                        {resultado.verificacaoCompleta ? (
                          <Text className="text-lg font-semibold text-zinc-900">
                            {Math.min(
                              resultado.verificacaoCompleta
                                .resistencia_efetiva_x,
                              resultado.verificacaoCompleta
                                .resistencia_efetiva_y,
                            ).toFixed(2)}{" "}
                            <Text className="text-xs font-normal text-zinc-500">
                              MPa
                            </Text>
                          </Text>
                        ) : (
                          <Text className="text-lg font-semibold text-zinc-900">
                            {resultado.resistencia.toFixed(2)}{" "}
                            <Text className="text-xs font-normal text-zinc-500">
                              MPa
                            </Text>
                          </Text>
                        )}
                      </View>
                    </View>
                  </View>
                </View>

                {/* Geometria da seção */}
                {secao && (
                  <View className="bg-zinc-50 rounded-2xl px-3.5 py-3">
                    <Text className="text-xs font-semibold text-zinc-600 mb-1">
                      Geometria da seção
                    </Text>
                    <Text className="text-zinc-700 text-sm">
                      Área da seção:{" "}
                      <Text className="font-semibold">
                        {secao.area.toFixed(2)} mm²
                      </Text>
                    </Text>
                    <Text className="text-zinc-700 text-sm">
                      Inércias: Ix ={" "}
                      <Text className="font-semibold">
                        {secao.Ix.toFixed(2)} mm⁴
                      </Text>
                      , Iy ={" "}
                      <Text className="font-semibold">
                        {secao.Iy.toFixed(2)} mm⁴
                      </Text>
                    </Text>
                    <Text className="text-zinc-700 text-sm">
                      Raios de giração: rx ={" "}
                      <Text className="font-semibold">
                        {secao.rx.toFixed(2)} mm
                      </Text>
                      , ry ={" "}
                      <Text className="font-semibold">
                        {secao.ry.toFixed(2)} mm
                      </Text>
                    </Text>
                  </View>
                )}

                {/* Esbeltez */}
                {resultado.verificacaoCompleta && (
                  <View className="bg-zinc-50 rounded-2xl px-3.5 py-3">
                    <Text className="text-xs font-semibold text-zinc-600 mb-1">
                      Esbeltez da barra
                    </Text>
                    <Text className="text-zinc-700 text-sm">
                      λx ={" "}
                      <Text className="font-semibold">
                        {resultado.verificacaoCompleta.esbeltez_x.toFixed(2)}
                      </Text>{" "}
                      · λy ={" "}
                      <Text className="font-semibold">
                        {resultado.verificacaoCompleta.esbeltez_y.toFixed(2)}
                      </Text>
                    </Text>
                    <Text className="text-zinc-700 text-sm">
                      λrel,x ={" "}
                      <Text className="font-semibold">
                        {resultado.verificacaoCompleta.esbeltez_rel_x.toFixed(
                          2,
                        )}
                      </Text>{" "}
                      · λrel,y ={" "}
                      <Text className="font-semibold">
                        {resultado.verificacaoCompleta.esbeltez_rel_y.toFixed(
                          2,
                        )}
                      </Text>
                    </Text>
                  </View>
                )}

                {/* Verificação de estabilidade */}
                {resultado.verificacaoCompleta && (
                  <View className="bg-zinc-50 rounded-2xl px-3.5 py-3">
                    <Text className="text-xs font-semibold text-zinc-600 mb-1">
                      Verificação de estabilidade (ELU)
                    </Text>
                    <Text className="text-zinc-700 text-sm">
                      Tensão normal σd:{" "}
                      <Text className="font-semibold">
                        {resultado.tensao.toFixed(2)} MPa
                      </Text>
                    </Text>
                    <Text className="text-zinc-700 text-sm">
                      Fatores de redução: kcₓ ={" "}
                      <Text className="font-semibold">
                        {resultado.verificacaoCompleta.kc_x.toFixed(2)}
                      </Text>
                      , kcᵧ ={" "}
                      <Text className="font-semibold">
                        {resultado.verificacaoCompleta.kc_y.toFixed(2)}
                      </Text>
                    </Text>
                    <Text className="text-zinc-700 text-sm">
                      Relação em x (≤ 1,0):{" "}
                      <Text className="font-semibold">
                        {resultado.verificacaoCompleta.ratio_x.toFixed(2)}
                      </Text>
                    </Text>
                    <Text className="text-zinc-700 text-sm">
                      Relação em y (≤ 1,0):{" "}
                      <Text className="font-semibold">
                        {resultado.verificacaoCompleta.ratio_y.toFixed(2)}
                      </Text>
                    </Text>
                    <Text
                      className={`mt-2 text-sm font-semibold ${
                        resultado.atende ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      {resultado.atende
                        ? "A peça atende ao estado limite último de compressão com instabilidade."
                        : "A peça não atende ao estado limite último. É necessário redimensionar a seção ou o arranjo estrutural."}
                    </Text>
                  </View>
                )}

                {erro ? (
                  <Text className="text-red-600 text-xs bg-red-50 px-3 py-2 rounded-2xl">
                    {erro}
                  </Text>
                ) : null}

                {Platform.OS === "android" ? (
                  <View className="gap-2">
                    <Pressable
                      onPress={salvarOuImprimirPdfResultados}
                      disabled={gerandoPdf}
                      className={`bg-emerald-600 py-3.5 rounded-2xl items-center flex-row justify-center gap-2 ${
                        gerandoPdf ? "opacity-60" : "active:opacity-80"
                      }`}
                    >
                      {gerandoPdf ? (
                        <ActivityIndicator color="#ffffff" />
                      ) : null}
                      <Text className="text-white font-semibold text-base">
                        {gerandoPdf ? "Gerando PDF…" : "Salvar/Imprimir PDF"}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={gerarPdfResultados}
                      disabled={gerandoPdf}
                      className={`bg-sky-600 py-3.5 rounded-2xl items-center flex-row justify-center gap-2 ${
                        gerandoPdf ? "opacity-60" : "active:opacity-80"
                      }`}
                    >
                      {gerandoPdf ? (
                        <ActivityIndicator color="#ffffff" />
                      ) : null}
                      <Text className="text-white font-semibold text-base">
                        {gerandoPdf ? "Gerando PDF…" : "Compartilhar PDF"}
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    onPress={gerarPdfResultados}
                    disabled={gerandoPdf}
                    className={`mt-1 bg-sky-600 py-3.5 rounded-2xl items-center flex-row justify-center gap-2 ${
                      gerandoPdf ? "opacity-60" : "active:opacity-80"
                    }`}
                  >
                    {gerandoPdf ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : null}
                    <Text className="text-white font-semibold text-base">
                      {gerandoPdf ? "Gerando PDF…" : "Gerar PDF para envio"}
                    </Text>
                  </Pressable>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
