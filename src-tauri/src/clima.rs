//! Clima ao lado da versão (opcional): Open-Meteo, gratuito e sem conta.
//! Só sai do PC o nome da cidade (para achar a posição) e depois a posição (para o tempo), e só se a pessoa ligar.

use serde_json::{json, Value};
use std::time::Duration;

fn agente() -> ureq::Agent {
    ureq::AgentBuilder::new().timeout(Duration::from_secs(8)).user_agent("RVC/1 (clima)").build()
}

/// Procura a cidade: devolve nome, região, país e posição (ou null se não achou).
pub fn buscar_cidade(nome: &str) -> Value {
    let nome: String = nome.chars().filter(|c| !c.is_control()).take(80).collect();
    if nome.trim().is_empty() {
        return Value::Null;
    }
    let Ok(r) = agente()
        .get("https://geocoding-api.open-meteo.com/v1/search")
        .query("name", nome.trim())
        .query("count", "1")
        .query("language", "pt")
        .call()
    else {
        return Value::Null;
    };
    let Ok(v) = r.into_json::<Value>() else { return Value::Null };
    let Some(c) = v["results"].get(0) else { return Value::Null };
    json!({ "nome": c["name"], "regiao": c["admin1"], "pais": c["country"], "lat": c["latitude"], "lon": c["longitude"] })
}

/// O tempo agora numa posição: temperatura, sensação, código do tempo (WMO), dia/noite, máxima, mínima, nascer e pôr do sol.
pub fn agora(lat: f64, lon: f64) -> Value {
    if !(-90.0..=90.0).contains(&lat) || !(-180.0..=180.0).contains(&lon) {
        return Value::Null;
    }
    let Ok(r) = agente()
        .get("https://api.open-meteo.com/v1/forecast")
        .query("latitude", &format!("{lat:.3}"))
        .query("longitude", &format!("{lon:.3}"))
        .query("current", "temperature_2m,apparent_temperature,weather_code,is_day")
        .query("daily", "temperature_2m_max,temperature_2m_min,sunrise,sunset")
        .query("timezone", "auto")
        .query("forecast_days", "1")
        .call()
    else {
        return Value::Null;
    };
    let Ok(v) = r.into_json::<Value>() else { return Value::Null };
    let c = &v["current"];
    json!({
        "temp": c["temperature_2m"], "sensacao": c["apparent_temperature"], "codigo": c["weather_code"], "dia": c["is_day"],
        "max": v["daily"]["temperature_2m_max"].get(0), "min": v["daily"]["temperature_2m_min"].get(0),
        "nascer": v["daily"]["sunrise"].get(0), "por": v["daily"]["sunset"].get(0),
    })
}
