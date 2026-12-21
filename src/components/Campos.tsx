import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { useTema } from '@/hooks/useTema';
import { TOQUE_MINIMO, espacio, letra, radio } from '@/theme/theme';
import { formatCelular, formatCedula, formatMiles, parseDinero, soloDigitos } from '@/utils/formato';
import { Texto } from './Texto';

interface CampoProps extends TextInputProps {
  etiqueta: string;
  opcional?: boolean;
  error?: string;
  ayuda?: string;
  prefijo?: ReactNode;
  grande?: boolean;
}

export function Etiqueta({ texto, opcional }: { texto: string; opcional?: boolean }) {
  return (
    <Texto negrita>
      {texto}
      {opcional ? <Texto suave> (Opcional)</Texto> : null}
    </Texto>
  );
}

export function Campo({ etiqueta, opcional, error, ayuda, prefijo, grande, style, multiline, ...resto }: CampoProps) {
  const c = useTema();
  const [enfocado, setEnfocado] = useState(false);
  return (
    <View style={{ gap: espacio.xs + 2 }}>
      <Etiqueta texto={etiqueta} opcional={opcional} />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: grande ? 68 : TOQUE_MINIMO + 4,
          paddingHorizontal: espacio.l,
          borderRadius: radio.m,
          borderWidth: 2,
          borderColor: error ? c.rojo : enfocado ? c.acento : c.borde,
          backgroundColor: c.campo,
          gap: espacio.s,
        }}
      >
        {prefijo}
        <TextInput
          accessibilityLabel={etiqueta}
          placeholderTextColor={c.esOscuro ? '#6F97A3' : '#8AA5AD'}
          multiline={multiline}
          {...resto}
          onFocus={(e) => {
            setEnfocado(true);
            resto.onFocus?.(e);
          }}
          onBlur={(e) => {
            setEnfocado(false);
            resto.onBlur?.(e);
          }}
          style={[
            {
              flex: 1,
              minWidth: 0,
              color: c.texto,
              fontSize: grande ? letra.enorme : letra.grande,
              fontWeight: grande ? '700' : '400',
              paddingVertical: espacio.m,
              minHeight: multiline ? 96 : undefined,
              textAlignVertical: multiline ? 'top' : 'center',
            },
            style,
          ]}
        />
      </View>
      {error ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.xs }} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle" size={18} color={c.rojo} />
          <Texto tipo="pequena" color={c.rojo} style={{ flex: 1 }}>{error}</Texto>
        </View>
      ) : ayuda ? (
        <Texto tipo="pequena" suave>{ayuda}</Texto>
      ) : null}
    </View>
  );
}

type SinValor = Omit<CampoProps, 'value' | 'onChangeText' | 'onChange'>;

export function CampoDinero({ valor, onChange, ...resto }: SinValor & { valor: number; onChange: (v: number) => void }) {
  return (
    <Campo
      grande
      placeholder="0"
      keyboardType="number-pad"
      {...resto}
      prefijo={<Texto tipo="titulo" negrita suave>$</Texto>}
      value={valor ? formatMiles(valor) : ''}
      onChangeText={(t) => onChange(parseDinero(t))}
    />
  );
}

export function CampoCedula({ valor, onChange, ...resto }: SinValor & { valor: string; onChange: (v: string) => void }) {
  return (
    <Campo
      placeholder="1.234.567.890"
      keyboardType="number-pad"
      {...resto}
      value={formatCedula(valor)}
      onChangeText={(t) => onChange(soloDigitos(t).slice(0, 12))}
    />
  );
}

export function CampoCelular({ valor, onChange, ...resto }: SinValor & { valor: string; onChange: (v: string) => void }) {
  return (
    <Campo
      placeholder="300 123 4567"
      keyboardType="number-pad"
      {...resto}
      value={formatCelular(valor)}
      onChangeText={(t) => onChange(soloDigitos(t).slice(0, 10))}
    />
  );
}

export function CampoPorcentaje({ valor, onChange, ...resto }: SinValor & { valor: string; onChange: (v: string) => void }) {
  return (
    <Campo
      placeholder="0"
      keyboardType="decimal-pad"
      {...resto}
      prefijo={<Texto tipo="titulo" negrita suave>%</Texto>}
      value={valor}
      onChangeText={(t) => onChange(t.replace(/[^\d.,]/g, '').slice(0, 6))}
    />
  );
}
