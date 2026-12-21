import { Text, type TextProps } from 'react-native';
import { useTema } from '@/hooks/useTema';
import { letra } from '@/theme/theme';

interface Props extends TextProps {
  tipo?: keyof typeof letra;
  suave?: boolean;
  negrita?: boolean;
  color?: string;
  centrado?: boolean;
}

export function Texto({ tipo = 'normal', suave, negrita, color, centrado, style, ...resto }: Props) {
  const c = useTema();
  return (
    <Text
      {...resto}
      style={[
        {
          fontSize: letra[tipo],
          color: color ?? (suave ? c.textoSuave : c.texto),
          fontWeight: negrita ? '700' : '400',
          textAlign: centrado ? 'center' : undefined,
        },
        style,
      ]}
    />
  );
}
