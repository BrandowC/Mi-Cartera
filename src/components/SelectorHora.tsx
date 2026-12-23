import { useState } from 'react';
import { View } from 'react-native';
import { espacio } from '@/theme/theme';
import { formatHora } from '@/utils/fechas';
import { Boton } from './Boton';
import { Etiqueta } from './Campos';
import { Chips } from './Opciones';
import { Texto } from './Texto';

const HORAS = Array.from({ length: 17 }, (_, i) => String(i + 5).padStart(2, '0'));
const MINUTOS = ['00', '15', '30', '45'];

/** Hora del cobro con botones; sirve igual en el celular y en la web. */
export function SelectorHora({ valor, onChange }: { valor: string; onChange: (v: string) => void }) {
  const [hora, minuto] = valor ? valor.split(':') : ['', '00'];
  const [abierto, setAbierto] = useState(false);
  return (
    <View style={{ gap: espacio.s }}>
      <Etiqueta texto="¿A qué hora te pagan?" />
      <Boton
        compacto
        variante="secundario"
        icono="time"
        titulo={abierto ? 'Listo' : valor ? `${formatHora(valor)} · Cambiar` : 'Poner la hora'}
        onPress={() => setAbierto(!abierto)}
      />
      {abierto ? <Chips
        valor={hora}
        onChange={(h) => onChange(h ? `${h}:${minuto}` : '')}
        opciones={[{ valor: '', nombre: 'Sin hora' }, ...HORAS.map((h) => ({ valor: h, nombre: formatHora(`${h}:00`).replace(':00', '') }))]}
      /> : null}
      {abierto && hora ? (
        <Chips
          valor={minuto}
          onChange={(m) => onChange(`${hora}:${m}`)}
          opciones={MINUTOS.map((m) => ({ valor: m, nombre: formatHora(`${hora}:${m}`) }))}
        />
      ) : null}
      <Texto tipo="pequena" suave>
        {valor ? `El aviso te llega a las ${formatHora(valor)} los días de cobro.` : 'Sin hora, el aviso llega a la hora general que está en Ajustes.'}
      </Texto>
    </View>
  );
}
