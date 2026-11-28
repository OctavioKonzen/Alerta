import { useEffect, useState } from 'react';
import { Switch, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from '../supabase';
import { cores, s } from '../estilo';

// Tempo minimo entre dois avisos da MESMA frase no celular (o Discord tem o seu,
// escolhido pelo administrador de cada servidor no site).
const OPCOES = [
  [30, '30 s'], [60, '1 min'], [120, '2 min'], [300, '5 min'], [360, '6 min'],
  [600, '10 min'], [900, '15 min'], [1800, '30 min'], [3600, '1 h'],
];

export default function ConfigCelular({ userId }) {
  const [intervalo, setIntervalo] = useState(360);
  const [som, setSom] = useState(true);
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    supabase.from('config_usuario').select('intervalo_celular, som_celular').eq('user_id', userId).maybeSingle()
      .then(({ data, error }) => {
        if (error) { setAviso('Configuracao ainda nao disponivel (falta o SQL 0014 na nuvem).'); return; }
        if (data) { setIntervalo(data.intervalo_celular); setSom(data.som_celular); }
      });
  }, [userId]);

  async function salvar(novo) {
    const cfg = { intervalo_celular: intervalo, som_celular: som, ...novo };
    setIntervalo(cfg.intervalo_celular); setSom(cfg.som_celular);
    const { error } = await supabase.from('config_usuario')
      .upsert({ user_id: userId, ...cfg, updated_at: new Date().toISOString() });
    setAviso(error ? 'Nao consegui salvar: ' + error.message : 'Salvo!');
  }

  return (
    <View style={s.cartao}>
      <Text style={[s.valor, { fontWeight: '700', marginBottom: 4 }]}>Notificacoes do celular</Text>
      <Text style={{ color: cores.fraco, fontSize: 13, marginBottom: 8 }}>
        Repetir a mesma frase no celular so depois de:
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {OPCOES.map(([seg, nome]) => (
          <TouchableOpacity key={seg} onPress={() => salvar({ intervalo_celular: seg })}
            style={{ paddingVertical: 6, paddingHorizontal: 10, borderRadius: 16, borderWidth: 1,
              borderColor: seg === intervalo ? cores.destaque : cores.borda,
              backgroundColor: seg === intervalo ? cores.destaque : 'transparent' }}>
            <Text style={{ color: seg === intervalo ? '#fff' : cores.texto, fontSize: 13 }}>{nome}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
        <Text style={s.valor}>Som da notificacao</Text>
        <Switch value={som} onValueChange={(v) => salvar({ som_celular: v })}
          trackColor={{ true: cores.destaque }} />
      </View>
      {aviso ? <Text style={{ color: cores.fraco, fontSize: 12, marginTop: 6 }}>{aviso}</Text> : null}
    </View>
  );
}
