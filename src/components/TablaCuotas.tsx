import { useState } from 'react';
import { View } from 'react-native';
import { useTema } from '@/hooks/useTema';
import { espacio } from '@/theme/theme';
import { fechaCorta } from '@/utils/fechas';
import { formatCOP, plural } from '@/utils/formato';
import type { CuotaCalculada, CuotaConEstado } from '@/utils/prestamos';
import { Insignia } from './Basicos';
import { Boton } from './Boton';
import { Texto } from './Texto';

const VISIBLES = 8;

export function TablaCuotas({ cuotas }: { cuotas: (CuotaCalculada | CuotaConEstado)[] }) {
  const c = useTema();
  const [todas, setTodas] = useState(false);
  const lista = todas ? cuotas : cuotas.slice(0, VISIBLES);
  return (
    <View>
      {lista.map((cuota) => (
        <View key={cuota.numero} style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.m, paddingVertical: espacio.m, borderBottomWidth: 1, borderBottomColor: c.suave }}>
          <Texto negrita suave style={{ width: 34 }}>{cuota.numero}</Texto>
          <View style={{ flex: 1 }}>
            <Texto>{fechaCorta(cuota.fecha)}</Texto>
            {'falta' in cuota && cuota.pagado > 0 && cuota.falta > 0 ? (
              <Texto tipo="mini" suave>Falta {formatCOP(cuota.falta)}</Texto>
            ) : null}
            {'diasAtraso' in cuota && cuota.diasAtraso > 0 ? (
              <Texto tipo="mini" color={c.rojo}>{plural(cuota.diasAtraso, 'día', 'días')} de atraso</Texto>
            ) : null}
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Texto negrita>{formatCOP(cuota.valor)}</Texto>
            {'estado' in cuota ? <Insignia estado={cuota.estado} /> : null}
          </View>
        </View>
      ))}
      {cuotas.length > VISIBLES ? (
        <Boton
          variante="texto"
          titulo={todas ? 'Ver menos' : `Ver las ${cuotas.length} cuotas`}
          onPress={() => setTodas(!todas)}
        />
      ) : null}
    </View>
  );
}
