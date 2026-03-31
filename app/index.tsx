import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import { calcularDiagonalTresPalitos } from "../src/domain/calculos";
import { Madeira } from "../src/domain/madeira";
import { SecaoRetangularComposta } from "../src/domain/secao";

import "./global.css";

const H_PALITO_MM = 1.94;
const B_PALITO_MM = 8.58;

export default function App() {
  const [nPalitos, setNPalitos] = useState("");
  const [comprimentoCm, setComprimentoCm] = useState("");
  const [cargaKgf, setCargaKgf] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [mostrarResultado, setMostrarResultado] = useState(false);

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
      classeResistencia: "C35",
      f_c0k: 25,
      E_m: 13000,
      kmod1: 1.1,
      kmod2: 0.9,
      gamma_m: 1.0,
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
      beta_c: 0.1,
    });

    setResultado(res);
    setMostrarResultado(true);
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
      className="flex-1 bg-zinc-100"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-4 py-6 pb-10"
        keyboardShouldPersistTaps="handled"
      >
        <View className="w-full max-w-xl self-center">
          <View className="bg-white rounded-3xl px-5 py-6 shadow-sm border border-zinc-100">
            {/* Cabeçalho */}
            <View className="mb-5">
              <Text className="text-xs font-semibold tracking-[0.2em] text-emerald-600 mb-1 uppercase">
                Dimensionamento
              </Text>
              <Text className="text-2xl font-semibold text-zinc-900">
                Diagonal de palitos em madeira
              </Text>
              <Text className="text-sm text-zinc-500 mt-2">
                Preencha os dados da aste comprimida para verificar a
                estabilidade segundo a NBR 7190.
              </Text>
            </View>

            {/* Inputs */}
            <View className="gap-4">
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
                  placeholder="Ex: 14"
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
                  placeholder="Ex: 100"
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
          </View>
        </View>
      </ScrollView>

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
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
