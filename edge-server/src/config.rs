//! Server Configuration Module

use anyhow::Result;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ServerConfig {
    pub server_id: String,
    pub server_name: String,
    
    // Network settings
    pub mqtt_port: u16,
    pub mqtt_tls_port: u16,
    pub coap_port: u16,
    pub http_port: u16,
    pub bind_address: String,
    
    // TLS settings
    pub tls_enabled: bool,
    pub tls_cert_path: Option<PathBuf>,
    pub tls_key_path: Option<PathBuf>,
    
    // Session settings
    pub session_lifetime: i64,  // seconds
    pub max_sessions: usize,
    
    // Storage settings
    pub storage_path: PathBuf,
    pub db_path: PathBuf,
    
    // Blockchain settings
    pub blockchain_enabled: bool,
    pub cardano_network: String,
    pub blockfrost_api_key: Option<String>,
    
    // Backend connection
    pub backend_url: String,
    pub backend_api_key: Option<String>,
}

impl Default for ServerConfig {
    fn default() -> Self {
        Self {
            server_id: uuid::Uuid::new_v4().to_string(),
            server_name: "IoT Edge Server".to_string(),
            
            mqtt_port: 1883,
            mqtt_tls_port: 8883,
            coap_port: 5683,
            http_port: 8080,
            bind_address: "0.0.0.0".to_string(),
            
            tls_enabled: false,
            tls_cert_path: None,
            tls_key_path: None,
            
            session_lifetime: 3600,
            max_sessions: 10000,
            
            storage_path: PathBuf::from("./data"),
            db_path: PathBuf::from("./data/edge.db"),
            
            blockchain_enabled: false,
            cardano_network: "preprod".to_string(),
            blockfrost_api_key: None,
            
            backend_url: "http://localhost:3000".to_string(),
            backend_api_key: None,
        }
    }
}

impl ServerConfig {
    pub fn load() -> Result<Self> {
        // Try to load from file, fallback to defaults
        let config_path = std::env::var("CONFIG_PATH")
            .unwrap_or_else(|_| "config/edge-server.toml".to_string());
        
        if std::path::Path::new(&config_path).exists() {
            let content = std::fs::read_to_string(&config_path)?;
            let config: ServerConfig = toml::from_str(&content)?;
            Ok(config)
        } else {
            // Use environment variables or defaults
            Ok(Self::from_env())
        }
    }
    
    fn from_env() -> Self {
        let mut config = Self::default();
        
        if let Ok(val) = std::env::var("SERVER_ID") {
            config.server_id = val;
        }
        if let Ok(val) = std::env::var("MQTT_PORT") {
            config.mqtt_port = val.parse().unwrap_or(1883);
        }
        if let Ok(val) = std::env::var("HTTP_PORT") {
            config.http_port = val.parse().unwrap_or(8080);
        }
        if let Ok(val) = std::env::var("BACKEND_URL") {
            config.backend_url = val;
        }
        if let Ok(val) = std::env::var("BLOCKFROST_API_KEY") {
            config.blockfrost_api_key = Some(val);
            config.blockchain_enabled = true;
        }
        
        config
    }
}
