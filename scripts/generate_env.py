#!/usr/bin/env python3
"""
Generate a secure .env file for local development.

This script generates secure random secrets for local development
and creates a .env file from .env.example.
"""

import secrets
import string
from pathlib import Path

def generate_secret(length: int = 32) -> str:
    """Generate a secure random secret."""
    alphabet = string.ascii_letters + string.digits + "!@#$%^&*"
    return ''.join(secrets.choice(alphabet) for _ in range(length))

def generate_env():
    """Generate .env file from .env.example with secure secrets."""
    example_path = Path(__file__).parent.parent / ".env.example"
    env_path = Path(__file__).parent.parent / ".env"
    
    if not example_path.exists():
        print(f"❌ .env.example not found at {example_path}")
        return False
    
    if env_path.exists():
        print(f"⚠️  .env already exists at {env_path}")
        response = input("Overwrite? (y/N): ").strip().lower()
        if response != 'y':
            print("Cancelled.")
            return False
    
    content = example_path.read_text(encoding="utf-8")
    lines = content.splitlines()
    
    new_lines = []
    for line in lines:
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            new_lines.append(line)
            continue
        
        if "=" in line:
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip()
            
            # Generate secure secrets for keys that need them
            if value == "change-me":
                if "SECRET" in key or "PASSWORD" in key or "JWT" in key:
                    new_value = generate_secret(32)
                    new_lines.append(f"{key}={new_value}")
                    print(f"Generated secret for {key}")
                else:
                    new_lines.append(line)
            else:
                new_lines.append(line)
        else:
            new_lines.append(line)
    
    env_path.write_text("\n".join(new_lines) + "\n", encoding="utf-8")
    print(f"\n✅ Generated {env_path}")
    return True

if __name__ == "__main__":
    generate_env()