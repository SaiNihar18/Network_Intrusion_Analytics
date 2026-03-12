import os
import sys

# Get the directory where THIS file (path_config.py) is located
script_dir = os.path.dirname(os.path.abspath(__file__))

# The project root is one level up from the /utils/ directory
project_root = os.path.dirname(script_dir)

# Add project_root to sys.path so scripts can easily import the utils folder from anywhere
if project_root not in sys.path:
    sys.path.append(project_root)
