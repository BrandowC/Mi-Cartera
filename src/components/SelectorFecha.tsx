import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTema } from '@/hooks/useTema';
import { TOQUE_MINIMO, espacio, radio } from '@/theme/theme';
import { deISO, fechaCorta, fechaLarga, finMes, hoyISO, inicioMes, nombreMes, sumarDias, sumarMeses } from '@/utils/fechas';
import { haptica } from '@/utils/haptica';
import { Etiqueta } from './Campos';
import { Texto } from './Texto';

const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** Campo de fecha con un calendario sencillo. */
export function SelectorFecha({ etiqueta, valor, onChange, maximo }: {
  etiqueta: string;
  valor: string;
  onChange: (v: string) => void;
  maximo?: string;
}) {
  const c = useTema();
  const [abierto, setAbierto] = useState(false);
  const [mes, setMes] = useState(inicioMes(valor));
  const hoy = hoyISO();

  const primerDia = (deISO(mes).getDay() + 6) % 7;
  const totalDias = Number(finMes(mes).slice(8));
  const celdas = [
    ...Array<null>(primerDia).fill(null),
    ...Array.from({ length: totalDias }, (_, i) => sumarDias(mes, i)),
  ];
  while (celdas.length % 7) celdas.push(null);

  const flecha = (icono: 'chevron-back' | 'chevron-forward', nombre: string, pasos: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nombre}
      onPress={() => setMes(sumarMeses(mes, pasos))}
      style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name={icono} size={26} color={c.acento} />
    </Pressable>
  );

  return (
    <View style={{ gap: espacio.s }}>
      <Etiqueta texto={etiqueta} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${etiqueta}: ${fechaCorta(valor)}. Cambiar`}
        onPress={() => {
          setMes(inicioMes(valor));
          setAbierto(!abierto);
        }}
        style={{
          minHeight: TOQUE_MINIMO + 4,
          flexDirection: 'row',
          alignItems: 'center',
          gap: espacio.m,
          paddingHorizontal: espacio.l,
          borderRadius: radio.m,
          borderWidth: 2,
          borderColor: abierto ? c.acento : c.borde,
          backgroundColor: c.campo,
        }}
      >
        <Ionicons name="calendar" size={22} color={c.acento} />
        <Texto tipo="grande" style={{ flex: 1 }}>{valor === hoy ? `Hoy, ${fechaCorta(valor)}` : fechaCorta(valor)}</Texto>
        <Ionicons name={abierto ? 'chevron-up' : 'chevron-down'} size={22} color={c.acento} />
      </Pressable>

      {abierto ? (
        <View style={{ backgroundColor: c.tarjeta, borderRadius: radio.m, borderWidth: 1, borderColor: c.borde, padding: espacio.s }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {flecha('chevron-back', 'Mes anterior', -1)}
            <Texto negrita centrado style={{ flex: 1, textTransform: 'capitalize' }}>{nombreMes(mes)}</Texto>
            {flecha('chevron-forward', 'Mes siguiente', 1)}
          </View>
          <View style={{ flexDirection: 'row' }}>
            {DIAS.map((d, i) => (
              <Texto key={i} tipo="mini" suave centrado style={{ flex: 1 }}>{d}</Texto>
            ))}
          </View>
          {Array.from({ length: celdas.length / 7 }, (_, fila) => (
            <View key={fila} style={{ flexDirection: 'row' }}>
              {celdas.slice(fila * 7, fila * 7 + 7).map((dia, i) => {
                const bloqueado = !dia || (maximo !== undefined && dia > maximo);
                const activo = dia === valor;
                return (
                  <Pressable
                    key={dia ?? `v${i}`}
                    disabled={bloqueado}
                    accessibilityLabel={dia ? fechaLarga(dia) : undefined}
                    onPress={() => {
                      if (!dia) return;
                      haptica.toque();
                      onChange(dia);
                      setAbierto(false);
                    }}
                    style={{
                      flex: 1,
                      height: 48,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: radio.s,
                      backgroundColor: activo ? c.primario : 'transparent',
                      borderWidth: dia === hoy ? 1.5 : 0,
                      borderColor: c.acento,
                      opacity: bloqueado ? 0.35 : 1,
                    }}
                  >
                    <Texto negrita={activo} color={activo ? c.textoSobrePrimario : c.texto}>{dia ? Number(dia.slice(8)) : ''}</Texto>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
