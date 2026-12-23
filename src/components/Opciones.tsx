import { Ionicons } from '@expo/vector-icons';
import { Pressable, Switch, TextInput, View } from 'react-native';
import { useTema } from '@/hooks/useTema';
import { TOQUE_MINIMO, espacio, letra, radio } from '@/theme/theme';
import { soloDigitos } from '@/utils/formato';
import { haptica } from '@/utils/haptica';
import { Etiqueta } from './Campos';
import { Texto } from './Texto';
import type { Icono } from './Boton';

export interface Opcion<T extends string> {
  valor: T;
  nombre: string;
  detalle?: string;
}

/** Botones grandes para escoger una opción. */
export function Opciones<T extends string>({ etiqueta, opciones, valor, onChange }: {
  etiqueta?: string;
  opciones: Opcion<T>[];
  valor: T | null;
  onChange: (v: T) => void;
}) {
  const c = useTema();
  return (
    <View style={{ gap: espacio.s }} accessibilityRole="radiogroup">
      {etiqueta ? <Etiqueta texto={etiqueta} /> : null}
      {opciones.map((o) => {
        const activa = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="radio"
            accessibilityState={{ checked: activa }}
            accessibilityLabel={o.nombre}
            onPress={() => {
              haptica.toque();
              onChange(o.valor);
            }}
            style={{
              minHeight: TOQUE_MINIMO + 6,
              flexDirection: 'row',
              alignItems: 'center',
              gap: espacio.m,
              padding: espacio.m,
              borderRadius: radio.m,
              borderWidth: 2,
              borderColor: activa ? c.acento : c.borde,
              backgroundColor: activa ? c.suave : c.tarjeta,
            }}
          >
            <Ionicons name={activa ? 'radio-button-on' : 'radio-button-off'} size={24} color={c.acento} />
            <View style={{ flex: 1 }}>
              <Texto negrita>{o.nombre}</Texto>
              {o.detalle ? <Texto tipo="pequena" suave>{o.detalle}</Texto> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Fila de chips para filtrar o escoger rápido. */
export function Chips<T extends string>({ opciones, valor, onChange }: {
  opciones: Opcion<T>[];
  valor: T | null;
  onChange: (v: T) => void;
}) {
  const c = useTema();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s }}>
      {opciones.map((o) => {
        const activa = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="button"
            accessibilityState={{ selected: activa }}
            accessibilityLabel={o.nombre}
            onPress={() => {
              haptica.toque();
              onChange(o.valor);
            }}
            style={{
              minHeight: 48,
              justifyContent: 'center',
              paddingHorizontal: espacio.l,
              borderRadius: radio.completo,
              borderWidth: 1.5,
              borderColor: activa ? c.primario : c.borde,
              backgroundColor: activa ? c.primario : c.tarjeta,
            }}
          >
            <Texto tipo="pequena" negrita color={activa ? c.textoSobrePrimario : c.texto}>{o.nombre}</Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Número con botones grandes de menos y más. */
export function Contador({ etiqueta, valor, onChange, min = 1, max = 999, error }: {
  etiqueta: string;
  valor: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  error?: string;
}) {
  const c = useTema();
  const boton = (icono: Icono, nombre: string, nuevo: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nombre}
      onPress={() => {
        haptica.toque();
        onChange(Math.min(Math.max(nuevo, min), max));
      }}
      style={{ width: 64, height: 64, borderRadius: radio.m, backgroundColor: c.suave, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name={icono} size={30} color={c.texto} />
    </Pressable>
  );
  return (
    <View style={{ gap: espacio.s }}>
      <Etiqueta texto={etiqueta} />
      <View style={{ flexDirection: 'row', gap: espacio.m, alignItems: 'center' }}>
        {boton('remove', 'Restar uno', valor - 1)}
        <TextInput
          accessibilityLabel={etiqueta}
          keyboardType="number-pad"
          value={valor || min === 0 ? String(valor) : ''}
          onChangeText={(t) => onChange(Math.min(Number(soloDigitos(t)), max))}
          style={{
            flex: 1,
            minWidth: 0,
            height: 64,
            borderRadius: radio.m,
            borderWidth: 2,
            borderColor: error ? c.rojo : c.borde,
            backgroundColor: c.campo,
            color: c.texto,
            fontSize: letra.enorme,
            fontWeight: '700',
            textAlign: 'center',
          }}
        />
        {boton('add', 'Sumar uno', valor + 1)}
      </View>
      {error ? <Texto tipo="pequena" color={c.rojo}>{error}</Texto> : null}
    </View>
  );
}

export function Interruptor({ titulo, detalle, valor, onChange, deshabilitado }: {
  titulo: string;
  detalle?: string;
  valor: boolean;
  onChange: (v: boolean) => void;
  deshabilitado?: boolean;
}) {
  const c = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.m, minHeight: TOQUE_MINIMO, opacity: deshabilitado ? 0.6 : 1 }}>
      <View style={{ flex: 1 }}>
        <Texto negrita>{titulo}</Texto>
        {detalle ? <Texto tipo="pequena" suave>{detalle}</Texto> : null}
      </View>
      <Switch
        accessibilityLabel={titulo}
        value={valor}
        disabled={deshabilitado}
        onValueChange={onChange}
        trackColor={{ true: c.acento, false: c.borde }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}
