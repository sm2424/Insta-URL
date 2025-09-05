import pandas as pd
import instaloader
import time
import random
import os

# Files
input_file = "results.xlsx"
output_file = "instagram_restaurants_with_followers.xlsx"

# Load Excel (if already exists, continue; else start fresh)
if os.path.exists(output_file):
    df = pd.read_excel(output_file)
else:
    df = pd.read_excel(input_file)
    df["Followers"] = None

# Initialize Instaloader
loader = instaloader.Instaloader()

# --- Login with your account ---
USERNAME = "shivsocialtalkers"
PASSWORD = "Sai@2040"
loader.login(USERNAME, PASSWORD)

# Process in batches of 5
batch_size = 5
pending_rows = df[df["Followers"].isna()]  # only rows not yet processed

for i, (idx, row) in enumerate(pending_rows.iterrows()):
    try:
        username = row["Link"].strip("/").split("/")[-1]
        profile = instaloader.Profile.from_username(loader.context, username)
        followers = profile.followers
        df.at[idx, "Followers"] = followers
        print(f"✅ {username}: {followers} followers")
    except Exception as e:
        print(f"❌ Error fetching {row['Link']}: {e}")
        df.at[idx, "Followers"] = "Error"

    # Stop after 5 accounts
    if (i + 1) % batch_size == 0:
        break

    # Small delay between requests
    time.sleep(random.uniform(5, 10))

# Save progress after every batch
df.to_excel(output_file, index=False)
print(f"\n💾 Progress saved! Processed {min(batch_size, len(pending_rows))} accounts.")
print("👉 Run the script again to process the next batch.")
