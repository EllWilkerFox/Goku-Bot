const CLIMAS = {
  0: '☀️ Despejado',
  1: '🌤️ Casi despejado',
  2: '⛅ Parcialmente nublado',
  3: '☁️ Nublado',
  45: '🌫️ Niebla',
  48: '🌫️ Niebla helada',
  51: '🌦️ Llovizna ligera',
  53: '🌦️ Llovizna',
  55: '🌦️ Llovizna fuerte',
  61: '🌧️ Lluvia ligera',
  63: '🌧️ Lluvia',
  65: '🌧️ Lluvia fuerte',
  71: '🌨️ Nieve ligera',
  73: '🌨️ Nieve',
  75: '🌨️ Nieve fuerte',
  80: '🌦️ Chubascos',
  81: '🌦️ Chubascos fuertes',
  95: '⛈️ Tormenta',
  96: '⛈️ Tormenta con granizo',
  99: '⛈️ Tormenta fuerte',
}

async function pedir(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) })
  if (!res.ok) throw new Error(`error ${res.status}`)
  return res.json()
}

export default {
  name: 'clima',
  commands: ['clima', 'tiempo'],
  category: 'info',
  description: 'Muestra el clima de una ciudad',

  async run({ reply, args }) {
    const ciudad = (args || []).join(' ').trim()
    if (!ciudad) return reply(['🌤️ *CLIMA*', '', 'Uso: *.clima Caracas*'].join('\n'))

    try {
      const geo = await pedir(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(ciudad)}&count=1&language=es&format=json`
      )
      const lugar = geo.results?.[0]
      if (!lugar) return reply(`❌ No encontré la ciudad *${ciudad}*.`)

      const datos = await pedir(
        `https://api.open-meteo.com/v1/forecast?latitude=${lugar.latitude}&longitude=${lugar.longitude}` +
          '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m' +
          '&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1'
      )

      const c = datos.current
      const d = datos.daily
      return reply(
        [
          '🌤️ *CLIMA*',
          '',
          `┃ Ciudad: *${[lugar.name, lugar.country].filter(Boolean).join(', ')}*`,
          `┃ Estado: *${CLIMAS[c.weather_code] ?? 'Desconocido'}*`,
          `┃ Ahora: *${c.temperature_2m}°C* (siente ${c.apparent_temperature}°C)`,
          `┃ Máx/Min: *${d.temperature_2m_max?.[0]}°C / ${d.temperature_2m_min?.[0]}°C*`,
          `┃ Humedad: *${c.relative_humidity_2m}%*`,
          `┃ Viento: *${c.wind_speed_10m} km/h*`,
        ].join('\n')
      )
    } catch {
      return reply('❌ No pude obtener el clima ahora. Inténtalo de nuevo en un momento.')
    }
  },
}
